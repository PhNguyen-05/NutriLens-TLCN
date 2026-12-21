const mongoose = require('mongoose');
const FoodRequest = require('../../src/models/FoodRequest');
const Food = require('../../src/models/Food');
const Notification = require('../../src/models/Notification');
const AdminActionLog = require('../../src/models/AdminActionLog');
const { approveFoodRequest } = require('../../src/controllers/adminFoodRequestController');
const {
  connectTestDatabase,
  clearTestDatabase,
  closeTestDatabase,
} = require('../helpers/db');
const {
  createTestUser,
  createTestAdmin,
  createTestFoodRequest,
  createTestFood,
  createMockHttpContext,
} = require('../helpers/factory');

describe('Integration Test: approveFoodRequest (Transaction + Đa Collection)', () => {
  beforeAll(async () => {
    // Bắt buộc bật useReplicaSet: true để MongoDB trong RAM hỗ trợ Transaction
    await connectTestDatabase({ useReplicaSet: true });
  });

  afterEach(async () => {
    await clearTestDatabase();
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await closeTestDatabase();
  });

  test('TC-INT-AFR-001 [Dương] - duyệt yêu cầu tạo món mới: ghi đồng bộ Food, FoodRequest, Notification và AdminActionLog', async () => {
    // Arrange
    const normalUser = await createTestUser();
    const adminUser = await createTestAdmin();
    const pendingRequest = await createTestFoodRequest(normalUser._id, {
      foodName: 'Cơm Gà Xối Mỡ',
      calories: 520,
      protein: 28,
      carbs: 58,
      fat: 19,
      servingSize: 350,
    });

    const { mockRequest, mockResponse } = createMockHttpContext({
      params: { id: pendingRequest._id.toString() },
      user: { id: adminUser._id.toString(), role: 'admin' },
      body: {
        foodName: 'Cơm Gà Xối Mỡ',
        foodGroup: 'Món chính',
        servingSize: 350,
        calories: 520,
        protein: 28,
        carbs: 58,
        fat: 19,
        adminNote: 'Đã kiểm duyệt số liệu dinh dưỡng',
      },
    });

    // Act
    await approveFoodRequest(mockRequest, mockResponse);

    // Assert: Kiểm tra HTTP response giả lập
    expect(mockResponse.statusCode).toBe(200);
    expect(mockResponse.jsonPayload.message).toContain('Phê duyệt yêu cầu thành công');

    // Assert: Kiểm tra trực tiếp dữ liệu trong cả 4 collection MongoDB
    const createdFood = await Food.findOne({ name: 'Cơm Gà Xối Mỡ' });
    expect(createdFood).not.toBeNull();
    expect(createdFood.foodCode).toBe('FOD-VN-0001');
    expect(createdFood.status).toBe('active');

    const updatedRequest = await FoodRequest.findById(pendingRequest._id);
    expect(updatedRequest.status).toBe('approved');
    expect(updatedRequest.approvedFoodId.toString()).toBe(createdFood._id.toString());
    expect(updatedRequest.reviewedBy.toString()).toBe(adminUser._id.toString());

    const notification = await Notification.findOne({
      userId: normalUser._id,
      type: 'food_request_approved',
    });
    expect(notification).not.toBeNull();

    const actionLog = await AdminActionLog.findOne({
      adminId: adminUser._id,
      actionType: 'approve_request',
      targetId: pendingRequest._id,
    });
    expect(actionLog).not.toBeNull();
  });

  test('TC-INT-AFR-002 [Dương] - duyệt yêu cầu mở lại món ẩn (requestType = reopen) kích hoạt lại Food thành active', async () => {
    // Arrange
    const normalUser = await createTestUser();
    const adminUser = await createTestAdmin();
    const hiddenFood = await createTestFood({ name: 'Phở Cuốn', status: 'hidden' });
    const reopenRequest = await createTestFoodRequest(normalUser._id, {
      requestType: 'reopen',
      targetFoodId: hiddenFood._id,
      foodName: 'Phở Cuốn',
    });

    const { mockRequest, mockResponse } = createMockHttpContext({
      params: { id: reopenRequest._id.toString() },
      user: { id: adminUser._id.toString(), role: 'admin' },
      body: { adminNote: 'Mở lại theo phản hồi' },
    });

    // Act
    await approveFoodRequest(mockRequest, mockResponse);

    // Assert
    expect(mockResponse.statusCode).toBe(200);
    const reactivatedFood = await Food.findById(hiddenFood._id);
    expect(reactivatedFood.status).toBe('active');

    const updatedRequest = await FoodRequest.findById(reopenRequest._id);
    expect(updatedRequest.status).toBe('approved');
  });

  test('TC-INT-AFR-003 [Âm] - rollback toàn bộ Transaction khi ghi AdminActionLog thất bại (không để sót Food rác)', async () => {
    // Arrange
    const normalUser = await createTestUser();
    const adminUser = await createTestAdmin();
    const pendingRequest = await createTestFoodRequest(normalUser._id, {
      foodName: 'Bánh Mì Chảo',
      calories: 400,
      protein: 20,
      carbs: 40,
      fat: 18,
    });

    // Giả lập lỗi DB xảy ra ở bước cuối cùng bên trong Transaction
    jest.spyOn(AdminActionLog, 'create').mockRejectedValueOnce(new Error('Simulated DB Failure'));
    jest.spyOn(console, 'error').mockImplementation(() => {});

    const { mockRequest, mockResponse } = createMockHttpContext({
      params: { id: pendingRequest._id.toString() },
      user: { id: adminUser._id.toString(), role: 'admin' },
      body: {
        foodName: 'Bánh Mì Chảo',
        calories: 400,
        protein: 20,
        carbs: 40,
        fat: 18,
      },
    });

    // Act
    await approveFoodRequest(mockRequest, mockResponse);

    // Assert: Controller trả về 500 và DB giữ nguyên trạng thái ban đầu nhờ rollback
    expect(mockResponse.statusCode).toBe(500);
    expect(await Food.countDocuments({ name: 'Bánh Mì Chảo' })).toBe(0);
    expect(await Notification.countDocuments({})).toBe(0);

    const unchangedRequest = await FoodRequest.findById(pendingRequest._id);
    expect(unchangedRequest.status).toBe('pending');
    expect(unchangedRequest.approvedFoodId).toBeNull();
  });

  test('TC-INT-AFR-004 [Âm] - trả về 409 Conflict khi món ăn trùng tên (không phân biệt hoa thường) đã active trong DB', async () => {
    // Arrange
    const normalUser = await createTestUser();
    const adminUser = await createTestAdmin();
    await createTestFood({ name: 'Bún Chả Hà Nội', status: 'active' });
    const duplicateRequest = await createTestFoodRequest(normalUser._id, {
      foodName: 'bún chả hà nội',
      calories: 450,
      protein: 25,
      carbs: 45,
      fat: 18,
    });

    const { mockRequest, mockResponse } = createMockHttpContext({
      params: { id: duplicateRequest._id.toString() },
      user: { id: adminUser._id.toString(), role: 'admin' },
      body: {
        foodName: 'bún chả hà nội',
        calories: 450,
        protein: 25,
        carbs: 45,
        fat: 18,
      },
    });

    // Act
    await approveFoodRequest(mockRequest, mockResponse);

    // Assert
    expect(mockResponse.statusCode).toBe(409);
    expect(mockResponse.jsonPayload.message).toContain('đã tồn tại');
    expect((await FoodRequest.findById(duplicateRequest._id)).status).toBe('pending');
  });

  test('TC-INT-AFR-005 [Biên] - trả về 400 kèm cờ canConfirmDiscrepancy khi Calo lệch > 30% và chưa xác nhận', async () => {
    // Arrange: theoKcal = 200 nhưng khai báo 450 kcal
    const normalUser = await createTestUser();
    const adminUser = await createTestAdmin();
    const requestItem = await createTestFoodRequest(normalUser._id);

    const { mockRequest, mockResponse } = createMockHttpContext({
      params: { id: requestItem._id.toString() },
      user: { id: adminUser._id.toString(), role: 'admin' },
      body: {
        foodName: 'Cháo Yến Mạch',
        calories: 450,
        protein: 25,
        carbs: 25,
        fat: 0,
        confirmCalorieDiscrepancy: false,
      },
    });

    // Act
    await approveFoodRequest(mockRequest, mockResponse);

    // Assert
    expect(mockResponse.statusCode).toBe(400);
    expect(mockResponse.jsonPayload.canConfirmDiscrepancy).toBe(true);
    expect(await Food.countDocuments({ name: 'Cháo Yến Mạch' })).toBe(0);
  });

  test('TC-INT-AFR-006 [Âm] - trả về 400 nếu ID yêu cầu không phải ObjectId hợp lệ và 404 nếu không tồn tại', async () => {
    // Arrange
    const adminUser = await createTestAdmin();
    const invalidCtx = createMockHttpContext({
      params: { id: 'khong-phai-object-id' },
      user: { id: adminUser._id.toString(), role: 'admin' },
    });
    const notFoundCtx = createMockHttpContext({
      params: { id: new mongoose.Types.ObjectId().toString() },
      user: { id: adminUser._id.toString(), role: 'admin' },
    });

    // Act
    await approveFoodRequest(invalidCtx.mockRequest, invalidCtx.mockResponse);
    await approveFoodRequest(notFoundCtx.mockRequest, notFoundCtx.mockResponse);

    // Assert
    expect(invalidCtx.mockResponse.statusCode).toBe(400);
    expect(notFoundCtx.mockResponse.statusCode).toBe(404);
    expect(notFoundCtx.mockResponse.jsonPayload.code).toBe('FOOD_REQUEST_NOT_FOUND');
  });

  test('TC-INT-AFR-007 [Âm] - không duyệt lại yêu cầu đã được xử lý', async () => {
    const user = await createTestUser();
    const admin = await createTestAdmin();
    const request = await createTestFoodRequest(user._id, { status: 'rejected' });
    const context = createMockHttpContext({ params: { id: request.id }, user: { id: admin.id, role: 'admin' } });
    await approveFoodRequest(context.mockRequest, context.mockResponse);
    expect(context.mockResponse.statusCode).toBe(400);
    expect((await FoodRequest.findById(request.id)).status).toBe('rejected');
  });

  test('TC-INT-AFR-008 [Âm] - không tạo món nếu tên món rỗng', async () => {
    const user = await createTestUser(); const admin = await createTestAdmin();
    // Model yêu cầu foodName; để dữ liệu gốc hợp lệ và kiểm tra controller
    // khi Admin gửi tên món chỉ gồm khoảng trắng.
    const request = await createTestFoodRequest(user._id, { foodName: 'Tên món ban đầu' });
    const context = createMockHttpContext({ params: { id: request.id }, user: { id: admin.id, role: 'admin' },
      body: { foodName: ' ', calories: 100, protein: 10, carbs: 10, fat: 2 } });
    await approveFoodRequest(context.mockRequest, context.mockResponse);
    expect(context.mockResponse.statusCode).toBe(400);
    expect(await Food.countDocuments({})).toBe(0);
  });

  test('TC-INT-AFR-009 [Âm] - từ chối calo âm trước khi ghi Food', async () => {
    const user = await createTestUser(); const admin = await createTestAdmin();
    const request = await createTestFoodRequest(user._id);
    const context = createMockHttpContext({ params: { id: request.id }, user: { id: admin.id, role: 'admin' },
      body: { foodName: 'Món calo âm', calories: -1, protein: 0, carbs: 0, fat: 0 } });
    await approveFoodRequest(context.mockRequest, context.mockResponse);
    expect(context.mockResponse.statusCode).toBe(400);
    expect(await Food.countDocuments({ name: 'Món calo âm' })).toBe(0);
  });

  test('TC-INT-AFR-010 [Biên] - chấp nhận calo và khẩu phần nhỏ nhất dương hợp lệ', async () => {
    const user = await createTestUser(); const admin = await createTestAdmin();
    const request = await createTestFoodRequest(user._id, { foodName: 'Món biên nhỏ' });
    const context = createMockHttpContext({ params: { id: request.id }, user: { id: admin.id, role: 'admin' },
      body: { foodName: 'Món biên nhỏ', calories: 0, protein: 0, carbs: 0, fat: 0, servingSize: 0.1 } });
    await approveFoodRequest(context.mockRequest, context.mockResponse);
    expect(context.mockResponse.statusCode).toBe(200);
    expect(await Food.findOne({ name: 'Món biên nhỏ' })).not.toBeNull();
  });
});
