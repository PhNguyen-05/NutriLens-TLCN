const baseConfig = require('./jest.config');

module.exports = {
  ...baseConfig,
 
  globalSetup: '<rootDir>/tests/globalSetup.js',
};
