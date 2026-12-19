// Thiết lập các biến môi trường giả lập để tránh lỗi thiếu secret khi import module
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-access-secret-key';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret-key';
process.env.JWT_RESET_SECRET = process.env.JWT_RESET_SECRET || 'test-reset-secret-key';

// Đảm bảo sau mỗi test luôn khôi phục đồng hồ thật nếu test đó có bật Fake Timers
afterEach(() => {
  jest.useRealTimers();
});