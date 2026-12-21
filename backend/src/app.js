const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

const authRoutes = require('./routes/authRoutes');
const adminUserRoutes = require('./routes/adminUserRoutes');
const adminCommunityRoutes = require('./routes/adminCommunityRoutes');
const adminFoodRoutes = require('./routes/adminFoodRoutes');
const adminFoodRequestRoutes = require('./routes/adminFoodRequestRoutes');

const adminBlogRoutes = require('./routes/adminBlogRoutes');
const blogRoutes = require('./routes/blogRoutes');

const adminExerciseRoutes = require('./routes/adminExerciseRoutes');

const profileRoutes = require('./routes/profileRoutes');
const foodRoutes = require('./routes/foodRoutes');
const exerciseRoutes = require('./routes/exerciseRoutes');
const mediaRoutes = require('./routes/mediaRoutes');
const communityRoutes = require('./routes/communityRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

const app = express();

app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || true, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads'), {
  // Frontend dev server (5173) cần được phép hiển thị ảnh từ API server (5000).
  setHeaders: (res) => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
}));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRoutes);
app.use('/api/admin/users', adminUserRoutes);
app.use('/api/admin/community', adminCommunityRoutes);
app.use('/api/admin/foods', adminFoodRoutes);
app.use('/api/admin/food-requests', adminFoodRequestRoutes);

app.use('/api/admin/blog', adminBlogRoutes);
app.use('/api/blog', blogRoutes);

app.use('/api/admin/exercises', adminExerciseRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/food', foodRoutes);
app.use('/api/exercises', exerciseRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/notifications', notificationRoutes);

app.use((req, res) => {
  res.status(404).json({ message: 'Không tìm thấy tài nguyên' });
});

app.use((err, req, res, next) => {
  console.error('[app] Lỗi không xử lý:', err.message);
  res.status(err.status || err.statusCode || 500).json({
    message: err.message || 'Lỗi hệ thống, vui lòng thử lại sau',
  });
});

module.exports = app;
