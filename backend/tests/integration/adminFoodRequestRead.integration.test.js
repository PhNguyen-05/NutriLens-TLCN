const FoodRequest = require('../../src/models/FoodRequest');
const Food = require('../../src/models/Food');
const { listFoodRequests, getFoodRequestDetail } = require('../../src/controllers/adminFoodRequestController');
const { connectTestDatabase, clearTestDatabase, closeTestDatabase } = require('../helpers/db');
const { createTestUser, createTestFoodRequest, createTestFood, createMockHttpContext } = require('../helpers/factory');

describe('Integration: admin food request listing and detail', () => {
  beforeAll(async () => { await connectTestDatabase(); });
  afterEach(async () => { await clearTestDatabase(); });
  afterAll(async () => { await closeTestDatabase(); });

  test('TC-INT-AFR-READ-001 [Dương] lọc/tìm/phân trang danh sách và tính summary', async () => {
    const user = await createTestUser({ fullName: 'Nguyễn Bếp' });
    await createTestFoodRequest(user.id, { foodName: 'Phở gà đặc biệt' });
    await createTestFoodRequest(user.id, { foodName: 'Bún chả nướng' });
    const ctx = createMockHttpContext({ query: { search: 'Phở', status: 'pending', sort: 'oldest', page: '1', limit: '1' } });
    await listFoodRequests(ctx.mockRequest, ctx.mockResponse);
    expect(ctx.mockResponse.statusCode).toBe(200);
    expect(ctx.mockResponse.jsonPayload.data).toHaveLength(1);
    expect(ctx.mockResponse.jsonPayload.pagination.total).toBe(1);
    expect(ctx.mockResponse.jsonPayload.summary.pending).toBe(2);
  });

  test('TC-INT-AFR-READ-002 [Âm/Dương] từ chối filter sai và cảnh báo món trùng ở chi tiết', async () => {
    const user = await createTestUser();
    const item = await createTestFoodRequest(user.id, { foodName: 'Phở gà đặc biệt' });
    await createTestFood({ name: 'Phở gà đặc biệt' });
    const bad = createMockHttpContext({ query: { status: 'unknown' } });
    await listFoodRequests(bad.mockRequest, bad.mockResponse);
    expect(bad.mockResponse.statusCode).toBe(400);
    const detail = createMockHttpContext({ params: { id: item.id } });
    await getFoodRequestDetail(detail.mockRequest, detail.mockResponse);
    expect(detail.mockResponse.statusCode).toBe(200);
    expect(detail.mockResponse.jsonPayload.duplicateWarning.isDuplicate).toBe(true);
  });
});
