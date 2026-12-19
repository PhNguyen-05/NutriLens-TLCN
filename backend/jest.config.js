/** @type {import('jest').Config} */
module.exports = {
  // Môi trường chạy là Node.js (không phải trình duyệt jsdom)
  testEnvironment: 'node',

  // Chỉ tìm các file test trong thư mục tests/ với đuôi .test.js
  // Giúp tách biệt hoàn toàn với file test/foodRequestImageStorage.test.js đang dùng node:test
  testMatch: ['**/tests/**/*.test.js'],

  // File chạy thiết lập môi trường trước mỗi file test
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],

  // Tự động xóa lịch sử gọi của các mock sau mỗi test case
  clearMocks: true,
  restoreMocks: true,

  // Cấu hình thu thập độ bao phủ (Coverage)
  collectCoverageFrom: [
    'src/utils/**/*.js',
    '!src/utils/mailer.js',    // Bỏ qua file gửi mail ngoài nếu chưa test integration
    '!src/utils/aiService.js', // Bỏ qua file gọi HTTP tới AI service
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],

  // Ngưỡng coverage mục tiêu (>= 70%)
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70,
    },
  },
};