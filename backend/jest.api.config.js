const base = require('./jest.config');

module.exports = {
  ...base,
  testMatch: ['**/tests/api/**/*.test.js'],
  coverageThreshold: undefined,
};