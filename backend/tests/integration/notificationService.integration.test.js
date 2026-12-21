const Notification = require('../../src/models/Notification');
const { createNotification, createWelcomeNotifications } = require('../../src/services/notificationService');
const { connectTestDatabase, clearTestDatabase, closeTestDatabase } = require('../helpers/db');
const { createTestUser } = require('../helpers/factory');

describe('Integration: notificationService + Notification', () => {
  beforeAll(async () => { await connectTestDatabase(); });
  afterEach(async () => { await clearTestDatabase(); jest.restoreAllMocks(); });
  afterAll(async () => { await closeTestDatabase(); });

  test('createNotification [Dương] lưu thông báo và trim tiêu đề/nội dung', async () => {
    const user = await createTestUser();
    const result = await createNotification({ userId: user.id, title: '  Xin chào  ', message: '  Nội dung  ' });
    expect(result.title).toBe('Xin chào'); expect(result.message).toBe('Nội dung');
    expect(await Notification.countDocuments({ userId: user.id })).toBe(1);
  });
  test('createNotification [Dương] mặc định type system, data rỗng và isRead false', async () => {
    const user = await createTestUser(); const item = await createNotification({ userId: user.id, title: 'T', message: 'M' });
    expect(item.type).toBe('system'); expect(item.data).toEqual({}); expect(item.isRead).toBe(false);
  });
  test('createNotification [Âm] bỏ qua khi thiếu tiêu đề hoặc nội dung bắt buộc', async () => {
    const user = await createTestUser();
    const missingTitle = await createNotification({ userId: user.id, title: '', message: 'Có nội dung' });
    const missingMessage = await createNotification({ userId: user.id, title: 'Có tiêu đề', message: '' });
    expect(missingTitle).toBeNull(); expect(missingMessage).toBeNull();
    expect(await Notification.countDocuments({ userId: user.id })).toBe(0);
  });
  test('createNotification [Biên] chống spam like cùng post trong 5 phút', async () => {
    const user = await createTestUser(); const data = { postId: 'post-1' };
    const first = await createNotification({ userId: user.id, title: 'Like', message: 'A thích bài viết', type: 'community_like', data });
    const second = await createNotification({ userId: user.id, title: 'Like khác', message: 'A thích bài viết', type: 'community_like', data });
    expect(second.id).toBe(first.id); expect(await Notification.countDocuments({ userId: user.id })).toBe(1);
  });
  test('createWelcomeNotifications [Dương] tạo đủ ba thông báo chào mừng', async () => {
    const user = await createTestUser(); await createWelcomeNotifications(user.id);
    expect(await Notification.countDocuments({ userId: user.id })).toBe(3);
    expect(await Notification.countDocuments({ userId: user.id, 'data.isWelcome': true })).toBe(1);
  });
  test('createWelcomeNotifications [Biên] gọi lần hai không tạo trùng thông báo', async () => {
    const user = await createTestUser(); await createWelcomeNotifications(user.id); await createWelcomeNotifications(user.id);
    expect(await Notification.countDocuments({ userId: user.id })).toBe(3);
  });
});
