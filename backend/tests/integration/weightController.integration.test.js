const UserProfile = require('../../src/models/UserProfile');
const WeightLog = require('../../src/models/WeightLog');
const { saveWeightLog, applyMilestoneWeight } = require('../../src/controllers/weightController');
const { getTodayDate } = require('../../src/utils/weightBaselineUtils');
const { connectTestDatabase, clearTestDatabase, closeTestDatabase } = require('../helpers/db');
const { createTestUser, createTestUserProfile, createMockHttpContext } = require('../helpers/factory');

describe('Integration: weightController + UserProfile + WeightLog', () => {
  beforeAll(async () => { await connectTestDatabase(); await UserProfile.init(); await WeightLog.init(); });
  afterEach(async () => { await clearTestDatabase(); });
  afterAll(async () => { await closeTestDatabase(); });
  const today = () => getTodayDate().toISOString().slice(0, 10);
  async function profileFor(weight = 65) {
    const user = await createTestUser();
    await createTestUserProfile(user.id, { currentWeightKg: weight, currentWeightRecordedDate: getTodayDate() });
    return user;
  }
  async function save(userId, body) {
    const ctx = createMockHttpContext({ body, user: { id: userId, role: 'user' } });
    await saveWeightLog(ctx.mockRequest, ctx.mockResponse); return ctx.mockResponse;
  }

  test('saveWeightLog [Dương] tạo log mới trong database và trả 201', async () => {
    const user = await profileFor(65); const res = await save(user.id, { weightKg: 65.5, recordedDate: today() });
    expect(res.statusCode).toBe(201); expect(await WeightLog.countDocuments({ user: user.id })).toBe(1);
  });
  test('saveWeightLog [Dương] ghi đè log và thêm editHistory', async () => {
    const user = await profileFor(65); await save(user.id, { weightKg: 65, recordedDate: today() });
    const res = await save(user.id, { weightKg: 65.2, recordedDate: today(), overwrite: true });
    const log = await WeightLog.findOne({ user: user.id });
    expect(res.statusCode).toBe(200); expect(log.weightKg).toBe(65.2); expect(log.editHistory).toHaveLength(2);
  });
  test('saveWeightLog [Âm] từ chối cân nặng ngoài khoảng', async () => {
    const user = await profileFor(); const res = await save(user.id, { weightKg: 301, recordedDate: today() });
    expect(res.statusCode).toBe(400); expect(await WeightLog.countDocuments({ user: user.id })).toBe(0);
  });
  test('saveWeightLog [Âm] từ chối ngày tương lai', async () => {
    const user = await profileFor(); const res = await save(user.id, { weightKg: 65, recordedDate: '2999-01-01' });
    expect(res.statusCode).toBe(400); expect(res.jsonPayload.code).toBe('FUTURE_DATE');
  });
  test('saveWeightLog [Âm] yêu cầu hồ sơ sức khỏe trước khi lưu log', async () => {
    const user = await createTestUser(); const res = await save(user.id, { weightKg: 65, recordedDate: today() });
    expect(res.statusCode).toBe(404); expect(await WeightLog.countDocuments({ user: user.id })).toBe(0);
  });
  test('saveWeightLog [Âm] trả 409 nếu ngày đã có log và overwrite chưa bật', async () => {
    const user = await profileFor(65); await save(user.id, { weightKg: 65, recordedDate: today() });
    const res = await save(user.id, { weightKg: 65.1, recordedDate: today() });
    expect(res.statusCode).toBe(409); expect(await WeightLog.countDocuments({ user: user.id })).toBe(1);
  });
  test.each([20, 300])('saveWeightLog [Biên] chấp nhận đúng cân nặng biên %s kg', async (weightKg) => {
    const user = await profileFor(weightKg); const res = await save(user.id, { weightKg, recordedDate: today() });
    expect(res.statusCode).toBe(201); expect((await WeightLog.findOne({ user: user.id })).weightKg).toBe(weightKg);
  });
  test('saveWeightLog [Biên] chặn lần cập nhật vượt quá giới hạn trong ngày', async () => {
    const user = await profileFor(65);
    await WeightLog.create({ user: user.id, weightKg: 65, recordedDate: getTodayDate(), updateCount: 5 });
    const res = await save(user.id, { weightKg: 65, recordedDate: today(), overwrite: true });
    expect(res.statusCode).toBe(429); expect(res.jsonPayload.code).toBe('DAILY_UPDATE_LIMIT_EXCEEDED');
  });

  test('applyMilestoneWeight [Dương] cập nhật mốc hồ sơ và đồng bộ log hôm nay', async () => {
    const user = await profileFor(65); const oldDate = new Date(Date.now() - 16 * 86400000);
    await UserProfile.updateOne({ user: user.id }, { $set: { baselineWeightUpdatedAt: oldDate, currentWeightRecordedDate: oldDate } });
    const ctx = createMockHttpContext({ body: { weightKg: 64 }, user: { id: user.id } });
    await applyMilestoneWeight(ctx.mockRequest, ctx.mockResponse);
    expect(ctx.mockResponse.statusCode).toBe(200);
    expect((await UserProfile.findOne({ user: user.id })).currentWeightKg).toBe(64);
    expect(await WeightLog.findOne({ user: user.id, recordedDate: getTodayDate() })).not.toBeNull();
  });
  test('applyMilestoneWeight [Âm] trả 404 nếu thiếu profile', async () => {
    const user = await createTestUser(); const ctx = createMockHttpContext({ user: { id: user.id }, body: {} });
    await applyMilestoneWeight(ctx.mockRequest, ctx.mockResponse); expect(ctx.mockResponse.statusCode).toBe(404);
  });
  test('applyMilestoneWeight [Âm] không cho áp dụng trước khi hết chu kỳ 14 ngày', async () => {
    const user = await profileFor(65); const ctx = createMockHttpContext({ user: { id: user.id }, body: {} });
    await applyMilestoneWeight(ctx.mockRequest, ctx.mockResponse);
    expect(ctx.mockResponse.statusCode).toBe(400); expect(ctx.mockResponse.jsonPayload.code).toBe('MILESTONE_NOT_REACHED');
  });
  test('applyMilestoneWeight [Biên] dùng latest log khi body không truyền cân nặng', async () => {
    const user = await profileFor(65); const oldDate = new Date(Date.now() - 16 * 86400000);
    await UserProfile.updateOne({ user: user.id }, { $set: { baselineWeightUpdatedAt: oldDate, currentWeightRecordedDate: oldDate } });
    const todayDate = getTodayDate(); await WeightLog.create({ user: user.id, weightKg: 64.5, recordedDate: todayDate });
    const ctx = createMockHttpContext({ user: { id: user.id }, body: {} }); await applyMilestoneWeight(ctx.mockRequest, ctx.mockResponse);
    expect(ctx.mockResponse.statusCode).toBe(200);
    expect((await UserProfile.findOne({ user: user.id })).currentWeightKg).toBe(64.5);
  });
});
