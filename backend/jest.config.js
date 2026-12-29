/** @type {import('jest').Config} */
module.exports = {
  
  testEnvironment: 'node',

  testMatch: ['**/tests/{unit,integration}/**/*.test.js'],

  
  setupFilesAfterEnv: ['<rootDir>/tests/setup.js'],

  
  clearMocks: true,
  restoreMocks: true,

  
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],

  
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70,
    },
  },


  testTimeout: 120000,
  collectCoverageFrom: [
    'src/utils/**/*.js',
    'src/services/otpService.js',
    'src/services/notificationService.js',
    'src/controllers/adminFoodRequestController.js',
    'src/controllers/weightController.js',
    'src/controllers/authController.js',
    '!src/utils/mailer.js',
    '!src/utils/aiService.js',
  ],
};

