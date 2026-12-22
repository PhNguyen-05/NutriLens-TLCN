const base = require('./jest.config');

module.exports = {
  ...base,
  testMatch: ['**/tests/api/**/*.test.js'],
  globalSetup: '<rootDir>/tests/globalSetup.js',
  coverageThreshold: undefined,
  coverageDirectory: 'coverage/api',
};
