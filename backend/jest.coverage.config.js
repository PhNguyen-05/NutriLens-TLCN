const base = require('./jest.config');

module.exports = {
  ...base,
  testMatch: [
    '**/tests/unit/**/*.test.js',
    '**/tests/integration/**/*.test.js',
    '**/tests/api/**/*.test.js',
  ],
  globalSetup: '<rootDir>/tests/globalSetup.js',
  coverageDirectory: 'coverage/all',
};
