const rateLimit = require('express-rate-limit');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  limit: 20, 
  message: { message: 'Quá nhiều yêu cầu đăng nhập, vui lòng thử lại sau' },
  standardHeaders: true,
  legacyHeaders: false,
});


const otpResendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  message: { message: 'Bạn đã yêu cầu gửi lại mã quá số lần cho phép, vui lòng thử lại sau 15 phút' },
  standardHeaders: true,
  legacyHeaders: false,
});


const authActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { message: 'Quá nhiều yêu cầu, vui lòng thử lại sau' },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { loginLimiter, otpResendLimiter, authActionLimiter };