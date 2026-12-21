const baseConfig = require('./jest.config');

module.exports = {
  ...baseConfig,
  // Chuẩn bị MongoDB binary một lần trước khi suite tạo server riêng.
  globalSetup: '<rootDir>/tests/globalSetup.js',
};
