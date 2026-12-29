const express = require('express');
const router = express.Router();

const {
  register,
  verifyOtp,
  resendOtp,
  login,
  googleLogin,
  refreshAccessToken,
  logout,
} = require('../controllers/authController');

const {
  changePassword,
  forgotPassword,
  resetPassword,
} = require('../controllers/passwordController');

const { authActionLimiter, otpResendLimiter, loginLimiter } = require('../middleware/rateLimiters');
const requireAuth = require('../middleware/auth');


router.post('/register', authActionLimiter, register);


router.post('/verify-otp', authActionLimiter, verifyOtp);


router.post('/resend-otp', otpResendLimiter, resendOtp);


router.post('/login', loginLimiter, login);


router.post('/google', loginLimiter, googleLogin);


router.post('/refresh-token', refreshAccessToken);


router.post('/forgot-password', authActionLimiter, forgotPassword);
router.post('/reset-password', authActionLimiter, resetPassword);


router.post('/logout', requireAuth, logout);


router.post('/change-password', requireAuth, changePassword);

module.exports = router;
