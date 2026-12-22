const { rejectFoodRequest } = require('../../src/controllers/adminFoodRequestController');
const FoodRequest = require('../../src/models/FoodRequest');
const Notification = require('../../src/models/Notification');
const AdminActionLog = require('../../src/models/AdminActionLog');
const { connectTestDatabase, clearTestDatabase, closeTestDatabase } = require('../helpers/db');
const { createTestUser, createTestAdmin, createTestFoodRequest, createMockHttpContext } = require('../helpers/factory');

describe('Integration: rejectFoodRequest', () => {
  beforeAll(async () => { await connectTestDatabase(); });
  afterEach(async () => { await clearTestDatabase(); jest.restoreAllMocks(); });
  afterAll(async () => { await closeTestDatabase(); });

  async function contextFor(request, admin, body = {}) {
    return createMockHttpContext({ params: { id: request.id }, body, user: { id: admin.id, role: 'admin' } });
  }

  test('[Dương] từ chối yêu cầu hợp lệ và ghi trạng thái, thông báo, nhật ký', async () => {
    const user = await createTestUser(); const admin = await createTestAdmin();
    const item = await createTestFoodRequest(user.id); const ctx = await contextFor(item, admin, { reason: 'Thiếu nguồn tham khảo' });
    await rejectFoodRequest(ctx.mockRequest, ctx.mockResponse);
    expect(ctx.mockResponse.statusCode).toBe(200);
    expect((await FoodRequest.findById(item.id)).rejectionReason).toBe('Thiếu nguồn tham khảo');
    expect(await Notification.countDocuments({ userId: user.id, type: 'food_request_rejected' })).toBe(1);
    expect(await AdminActionLog.countDocuments({ adminId: admin.id, actionType: 'reject_request' })).toBe(1);
  });

  test('[Âm] trả 400 nếu ID sai định dạng', async () => {
    const admin = await createTestAdmin(); const ctx = createMockHttpContext({ params: { id: 'sai-id' }, user: { id: admin.id } });
    await rejectFoodRequest(ctx.mockRequest, ctx.mockResponse);
    expect(ctx.mockResponse.statusCode).toBe(400);
  });

  test('[Âm] trả 404 nếu yêu cầu không tồn tại', async () => {
    const admin = await createTestAdmin(); const ctx = createMockHttpContext({ params: { id: '507f1f77bcf86cd799439011' }, user: { id: admin.id } });
    await rejectFoodRequest(ctx.mockRequest, ctx.mockResponse);
    expect(ctx.mockResponse.statusCode).toBe(404);
  });

  test('[Âm] yêu cầu lý do từ chối và giữ request pending nếu thiếu lý do', async () => {
    const user = await createTestUser(); const admin = await createTestAdmin(); const item = await createTestFoodRequest(user.id);
    const ctx = await contextFor(item, admin, { reason: '   ' }); await rejectFoodRequest(ctx.mockRequest, ctx.mockResponse);
    expect(ctx.mockResponse.statusCode).toBe(400);
    expect((await FoodRequest.findById(item.id)).status).toBe('pending');
  });

  test('[Biên] từ chối request reopen với lý do đã trim và adminNote rỗng thành null', async () => {
    const user = await createTestUser(); const admin = await createTestAdmin();
    const item = await createTestFoodRequest(user.id, { requestType: 'reopen' });
    const ctx = await contextFor(item, admin, { reason: '  Món chưa phù hợp  ', adminNote: '  ' });
    await rejectFoodRequest(ctx.mockRequest, ctx.mockResponse);
    const saved = await FoodRequest.findById(item.id);
    expect(saved.status).toBe('rejected'); expect(saved.rejectionReason).toBe('Món chưa phù hợp');
    expect(saved.adminNote).toBeNull();
    expect((await Notification.findOne({ userId: user.id })).title).toContain('mở lại');
  });
});
