
const mongoose = require('mongoose');
const dns = require('dns');
const BlogEngagementEvent = require('../models/BlogEngagementEvent');

/**
 * Kết nối tới MongoDB.
 * Gọi hàm này trước khi app.listen() trong server.js
 */
async function connectDB() {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    throw new Error('Thiếu biến môi trường MONGO_URI trong file .env');
  }

  // Bảo vệ môi trường staging:
  // Chỉ cho phép database, user và cluster đã được phê duyệt.
  if (process.env.DEPLOY_ENV === 'staging') {
    let parsedUri;
    let databaseName;
    let username;
    let authSource;

    try {
      parsedUri = new URL(uri);

      databaseName = decodeURIComponent(
        parsedUri.pathname.replace(/^\/+/, '').split('/')[0] || ''
      );

      username = decodeURIComponent(parsedUri.username);
      authSource = parsedUri.searchParams.get('authSource');
    } catch {
      throw new Error(
        '[MongoDB] Từ chối khởi động: MONGO_URI không hợp lệ.'
      );
    }

    // Chỉ chấp nhận MongoDB Atlas SRV.
    if (parsedUri.protocol !== 'mongodb+srv:') {
      throw new Error(
        '[MongoDB] Staging chỉ chấp nhận kết nối MongoDB Atlas SRV.'
      );
    }

    // Kiểm tra hostname của Cluster0.
    if (
      parsedUri.hostname.toLowerCase() !==
      'cluster0.5fnxwhk.mongodb.net'
    ) {
      throw new Error(
        '[MongoDB] Từ chối khởi động staging: hostname không được phép.'
      );
    }

    // Chỉ cho phép database staging.
    if (databaseName !== 'nutrilens_staging') {
      throw new Error(
        '[MongoDB] Từ chối khởi động staging: ' +
        'chỉ được phép sử dụng database nutrilens_staging.'
      );
    }

    // Chỉ cho phép tài khoản staging.
    if (username !== 'nutrilens-staging-app') {
      throw new Error(
        '[MongoDB] Từ chối khởi động staging: ' +
        'phải sử dụng tài khoản nutrilens-staging-app.'
      );
    }

    // Kiểm tra authentication database.
    if (authSource !== 'admin') {
      throw new Error(
        '[MongoDB] Từ chối khởi động staging: authSource phải là admin.'
      );
    }
  }

  // Cấu hình DNS cho MongoDB Atlas SRV.
  if (uri.startsWith('mongodb+srv://')) {
    const dnsServers = (
      process.env.MONGO_DNS_SERVERS || '8.8.8.8,1.1.1.1'
    )
      .split(',')
      .map((server) => server.trim())
      .filter(Boolean);

    if (dnsServers.length > 0) {
      dns.setServers(dnsServers);
    }
  }

  // Theo dõi trạng thái kết nối MongoDB.
  mongoose.connection.on('connected', () => {
    console.log('[MongoDB] Đã kết nối thành công');
  });

  mongoose.connection.on('error', (err) => {
    console.error('[MongoDB] Lỗi kết nối:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[MongoDB] Mất kết nối');
  });

  // Kết nối tới MongoDB.
  await mongoose.connect(uri);

  // Tạo index cho BlogEngagementEvent.
  await BlogEngagementEvent.createIndexes();

  // Dọn dẹp index cũ không còn sử dụng trong collection weightlogs.
  try {
    const weightlogsCollection =
      mongoose.connection.db.collection('weightlogs');

    const indexes = await weightlogsCollection.indexes();

    if (
      indexes.some(
        (idx) => idx.name === 'user_1_recordedOn_1'
      )
    ) {
      await weightlogsCollection.dropIndex(
        'user_1_recordedOn_1'
      );

      console.log(
        '[MongoDB] Đã xóa index cũ user_1_recordedOn_1 ' +
        'khỏi collection weightlogs'
      );
    }
  } catch (indexErr) {
    // Giữ nguyên hành vi hiện tại nếu index không tồn tại
    // hoặc không thể thực hiện thao tác kiểm tra.
  }
}

module.exports = connectDB;
