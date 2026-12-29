jest.mock('../../src/utils/mailer', () => ({
  sendOtpEmail: jest.fn().mockResolvedValue(true),
  sendSecurityAlertEmail: jest.fn().mockResolvedValue(true),
}));

jest.mock('../../src/services/mediaStorage', () => ({
  uploadBufferToGridFS: jest.fn().mockResolvedValue({ id: 'mock-gridfs-id', url: '/api/media/mock-gridfs-id' }),
  deleteMediaById: jest.fn().mockResolvedValue(true),
  findMediaFileById: jest.fn().mockResolvedValue(null),
  openMediaDownloadStream: jest.fn(),
}));

const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Food = require('../../src/models/Food');
const FoodRequest = require('../../src/models/FoodRequest');
const Exercise = require('../../src/models/Exercise');
const ExerciseLog = require('../../src/models/ExerciseLog');
const UserProfile = require('../../src/models/UserProfile');
const Notification = require('../../src/models/Notification');
const BlogPost = require('../../src/models/BlogPost');
const { CommunityPost } = require('../../src/models/CommunityPost');
const { sendOtpEmail } = require('../../src/utils/mailer');
const { signAccessToken } = require('../../src/utils/jwt');
const { connectTestDatabase, clearTestDatabase, closeTestDatabase } = require('../helpers/db');
const { createTestUser, createTestAdmin } = require('../helpers/factory');

const token = (user) => signAccessToken({ id: user.id, role: user.role });

beforeAll(async () => {
  await connectTestDatabase();
  await User.init();
});

afterEach(async () => {
  await clearTestDatabase();
  jest.clearAllMocks();
});

afterAll(closeTestDatabase);

describe('Auth advanced HTTP routes', () => {
  test('TC-AUTH-006/007 [Dương/Âm] forgot-password -> verify-otp -> reset-password -> change-password', async () => {
    const user = await createTestUser({ email: 'flow-auth@example.com' });

    await request(app).post('/api/auth/forgot-password').send({ email: user.email }).expect(200);
    expect(sendOtpEmail).toHaveBeenCalledTimes(1);
    const otp = sendOtpEmail.mock.calls[0][1];

    const verifyBad = await request(app)
      .post('/api/auth/verify-otp')
      .send({ email: user.email, otp: '000000', purpose: 'reset' });
    expect(verifyBad.status).toBe(400);

    const verifyOk = await request(app)
      .post('/api/auth/verify-otp')
      .send({ email: user.email, otp, purpose: 'reset' })
      .expect(200);
    expect(verifyOk.body.resetToken).toBeTruthy();

    await request(app)
      .post('/api/auth/reset-password')
      .send({
        email: user.email,
        resetToken: 'invalid-reset-token',
        newPassword: 'MatKhauMoi@123',
        confirmNewPassword: 'MatKhauMoi@123',
      })
      .expect(401);

    await request(app)
      .post('/api/auth/reset-password')
      .send({
        email: user.email,
        resetToken: verifyOk.body.resetToken,
        newPassword: 'MatKhauMoi@123',
        confirmNewPassword: 'MatKhauMoi@123',
      })
      .expect(200);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'MatKhauMoi@123' })
      .expect(200);

    const authHeader = { Authorization: `Bearer ${loginRes.body.accessToken}` };

    await request(app)
      .post('/api/auth/change-password')
      .set(authHeader)
      .send({
        currentPassword: 'SaiMatKhau@123',
        newPassword: 'MatKhauMoi2@123',
        confirmNewPassword: 'MatKhauMoi2@123',
      })
      .expect(401);

    await request(app)
      .post('/api/auth/change-password')
      .set(authHeader)
      .send({
        currentPassword: 'MatKhauMoi@123',
        newPassword: 'MatKhauMoi2@123',
        confirmNewPassword: 'MatKhauMoi2@123',
        refreshToken: loginRes.body.refreshToken,
      })
      .expect(200);

    await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'MatKhauMoi2@123' })
      .expect(200);
  });

  test('verify-otp & resend-otp [Dương/Âm] kích hoạt tài khoản pending qua HTTP', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({
        fullName: 'Người Dùng Mới',
        email: 'pending-http@example.com',
        password: 'MatKhau@123',
        confirmPassword: 'MatKhau@123',
        dateOfBirth: '2000-01-01',
        healthDisclaimerAccepted: true,
      })
      .expect(201);

    await request(app)
      .post('/api/auth/resend-otp')
      .send({ email: 'pending-http@example.com', purpose: 'register' })
      .expect(200);

    const latestOtp = sendOtpEmail.mock.calls.at(-1)[1];
    await request(app)
      .post('/api/auth/verify-otp')
      .send({ email: 'pending-http@example.com', otp: latestOtp, purpose: 'register' })
      .expect(200);

    const activated = await User.findOne({ email: 'pending-http@example.com' });
    expect(activated.status).toBe('active');
  });
});

describe('Food search & user FoodRequest APIs', () => {
  test('[Dương/Âm] tìm kiếm món ăn active và bỏ qua món hidden', async () => {
    await Food.create([
      { name: 'Phở bò tái', slug: 'pho-bo-tai', calories: 420, protein: 25, carbs: 50, fat: 12, status: 'active' },
      { name: 'Phở ẩn', slug: 'pho-an', calories: 300, protein: 15, carbs: 40, fat: 8, status: 'hidden' },
    ]);

    const res = await request(app).get('/api/food/search?query=Phở').expect(200);
    const names = (res.body.foods || res.body.data || []).map((f) => f.name);
    expect(names).toContain('Phở bò tái');
    expect(names).not.toContain('Phở ẩn');
  });

  test('[Dương/Âm] user tạo, xem, sửa, xóa yêu cầu món ăn và chống IDOR', async () => {
    const owner = await createTestUser();
    const other = await createTestUser();
    const ownerAuth = { Authorization: `Bearer ${token(owner)}` };
    const otherAuth = { Authorization: `Bearer ${token(other)}` };

    const created = await request(app)
      .post('/api/food/requests')
      .set(ownerAuth)
      .send({
        name: 'Bún riêu cua',
        caloriesPer100g: 120,
        proteinPer100g: 8,
        carbPer100g: 14,
        fatPer100g: 3,
      })
      .expect(201);

    const requestId = created.body.request?._id || created.body.data?._id || created.body._id;
    expect(requestId).toBeTruthy();

    const listRes = await request(app).get('/api/food/requests').set(ownerAuth).expect(200);
    expect(JSON.stringify(listRes.body)).toContain('Bún riêu cua');

    await request(app)
      .patch(`/api/food/requests/${requestId}`)
      .set(otherAuth)
      .send({
        name: 'Chiếm quyền sửa',
        caloriesPer100g: 100,
        proteinPer100g: 5,
        carbPer100g: 10,
        fatPer100g: 4,
      })
      .expect(404);

    await request(app)
      .patch(`/api/food/requests/${requestId}`)
      .set(ownerAuth)
      .send({
        name: 'Bún riêu cua đồng',
        caloriesPer100g: 125,
        proteinPer100g: 9,
        carbPer100g: 14,
        fatPer100g: 3.5,
      })
      .expect(200);

    await request(app).delete(`/api/food/requests/${requestId}`).set(otherAuth).expect(404);
    await request(app).delete(`/api/food/requests/${requestId}`).set(ownerAuth).expect(200);
    expect(await FoodRequest.findById(requestId)).toBeNull();
  });
});

describe('Exercise calculate & custom exercise APIs', () => {
  test('[Dương/Âm] tính calo tập luyện và quản lý bài tập cá nhân', async () => {
    const user = await createTestUser();
    const auth = { Authorization: `Bearer ${token(user)}` };

    await UserProfile.create({
      user: user.id,
      heightCm: 170,
      currentWeightKg: 60,
      currentWeightRecordedDate: new Date(),
      activityLevel: 'moderate',
      healthGoal: 'maintain_weight',
    });

    const ex = await Exercise.create({
      name: 'Chạy bộ nhẹ',
      slug: 'chay-bo-nhe',
      category: 'cardio',
      met: 7,
      defaultDurationMinutes: 30,
      isActive: true,
    });

    await request(app)
      .post('/api/exercises/calculate')
      .set(auth)
      .send({ exerciseId: ex.id, durationMinutes: 0 })
      .expect(400);

    const calcRes = await request(app)
      .post('/api/exercises/calculate')
      .set(auth)
      .send({ exerciseId: ex.id, durationMinutes: 30 })
      .expect(200);
    expect(calcRes.body.caloriesBurned).toBeGreaterThan(0);

    const custom = await request(app)
      .post('/api/exercises/custom')
      .set(auth)
      .send({ name: 'Nhảy dây tại nhà', category: 'cardio', met: 8, defaultDurationMinutes: 20 })
      .expect(201);
    const customId = custom.body.exercise?._id || custom.body.data?._id;
    expect(customId).toBeTruthy();

    await request(app).delete(`/api/exercises/custom/${customId}`).set(auth).expect(200);
    expect(await Exercise.findById(customId)).toBeNull();

    // Khi bài tập cá nhân đã có log -> chuyển sang ẩn (soft-hide)
    const custom2 = await request(app)
      .post('/api/exercises/custom')
      .set(auth)
      .send({ name: 'Leo cầu thang', category: 'cardio', met: 6, defaultDurationMinutes: 15 })
      .expect(201);
    const custom2Id = custom2.body.exercise?._id || custom2.body.data?._id;
    await ExerciseLog.create({
      userId: user.id,
      exerciseId: custom2Id,
      exerciseName: 'Leo cầu thang',
      met: 6,
      durationMinutes: 15,
      weightKg: 60,
      caloriesBurned: 90,
      date: '2026-06-01',
    });
    await request(app).delete(`/api/exercises/custom/${custom2Id}`).set(auth).expect(200);
    expect((await Exercise.findById(custom2Id)).isActive).toBe(false);
  });
});

describe('Profile dashboard-stats, nutrition-goal & avatar APIs', () => {
  test('[Dương/Âm] lấy dashboard-stats, đề xuất/lưu nutrition-goal và upload avatar', async () => {
    const user = await createTestUser();
    const auth = { Authorization: `Bearer ${token(user)}` };

    await UserProfile.create({
      user: user.id,
      heightCm: 170,
      currentWeightKg: 65,
      currentWeightRecordedDate: new Date(),
      activityLevel: 'moderate',
      healthGoal: 'maintain_weight',
      healthMetrics: { bmi: 22.49, bmiCategory: 'Bình thường', bmr: 1600, tdee: 2480 },
    });

    const stats = await request(app).get('/api/profile/dashboard-stats').set(auth).expect(200);
    expect(stats.body).toHaveProperty('netCalories');
    expect(stats.body).toHaveProperty('profile');

    await request(app).get('/api/profile/nutrition-goal/proposal?goal=invalid').set(auth).expect(400);
    const proposal = await request(app)
      .get('/api/profile/nutrition-goal/proposal?goal=lose_weight')
      .set(auth)
      .expect(200);
    expect(proposal.body.nutritionGoal.calorieTarget).toBeGreaterThan(0);

    const savedGoal = await request(app)
      .put('/api/profile/nutrition-goal')
      .set(auth)
      .send({ goal: 'lose_weight', acknowledgeUnsafeGoal: true })
      .expect(200);
    expect(savedGoal.body.nutritionGoal.goal).toBe('lose_weight');

    await request(app).post('/api/profile/avatar').set(auth).expect(400);
    const avatarRes = await request(app)
      .post('/api/profile/avatar')
      .set(auth)
      .attach('avatar', Buffer.from('fake-png-bytes'), { filename: 'avatar.png', contentType: 'image/png' })
      .expect(200);
    expect(avatarRes.body.user.avatarUrl).toBe('/api/media/mock-gridfs-id');
  });
});

describe('Notifications HTTP & IDOR APIs', () => {
  test('[Dương/Âm] đọc, đếm chưa đọc, đánh dấu đã đọc, xóa và chặn IDOR', async () => {
    const owner = await createTestUser();
    const other = await createTestUser();
    const ownerAuth = { Authorization: `Bearer ${token(owner)}` };
    const otherAuth = { Authorization: `Bearer ${token(other)}` };

    await request(app).get('/api/notifications').expect(401);

    const n1 = await Notification.create({ userId: owner.id, title: 'TB 1', message: 'Nội dung 1', isRead: false });
    const n2 = await Notification.create({ userId: owner.id, title: 'TB 2', message: 'Nội dung 2', isRead: false });

    const list = await request(app).get('/api/notifications').set(ownerAuth).expect(200);
    expect(list.body.data.length).toBeGreaterThanOrEqual(2);

    const countBefore = await request(app).get('/api/notifications/unread-count').set(ownerAuth).expect(200);
    expect(countBefore.body.unreadCount).toBe(list.body.data.length);

    await request(app).patch(`/api/notifications/${n1.id}/read`).set(otherAuth).expect(404);
    await request(app).patch(`/api/notifications/${n1.id}/read`).set(ownerAuth).expect(200);
    await request(app).patch('/api/notifications/read-all').set(ownerAuth).expect(200);

    const countAfter = await request(app).get('/api/notifications/unread-count').set(ownerAuth).expect(200);
    expect(countAfter.body.unreadCount).toBe(0);

    await request(app).delete(`/api/notifications/${n2.id}`).set(otherAuth).expect(404);
    await request(app).delete(`/api/notifications/${n2.id}`).set(ownerAuth).expect(200);
    await request(app).delete('/api/notifications/clear-all').set(ownerAuth).expect(200);
    expect(await Notification.countDocuments({ userId: owner.id })).toBe(0);
  });
});

describe('Community comments, Blog interactions & Admin analytics APIs', () => {
  test('[Dương/Âm] sửa/xóa bình luận cộng đồng và chống IDOR', async () => {
    const author = await createTestUser();
    const other = await createTestUser();
    const authorAuth = { Authorization: `Bearer ${token(author)}` };
    const otherAuth = { Authorization: `Bearer ${token(other)}` };

    const post = await CommunityPost.create({ authorId: author.id, content: 'Bài viết test comment' });
    const commentRes = await request(app)
      .post(`/api/community/posts/${post.id}/comments`)
      .set(authorAuth)
      .send({ content: 'Bình luận gốc' })
      .expect(201);
    const commentId = commentRes.body.comments?.[0]?._id;
    expect(commentId).toBeTruthy();

    await request(app)
      .put(`/api/community/posts/${post.id}/comments/${commentId}`)
      .set(otherAuth)
      .send({ content: 'Sửa trộm' })
      .expect(403);

    await request(app)
      .put(`/api/community/posts/${post.id}/comments/${commentId}`)
      .set(authorAuth)
      .send({ content: 'Bình luận đã sửa' })
      .expect(200);

    await request(app)
      .delete(`/api/community/posts/${post.id}/comments/${commentId}`)
      .set(otherAuth)
      .expect(403);

    await request(app)
      .delete(`/api/community/posts/${post.id}/comments/${commentId}`)
      .set(authorAuth)
      .expect(200);
  });

  test('[Dương/Âm] blog view/favorite và các endpoint analytics của admin', async () => {
    const user = await createTestUser();
    const admin = await createTestAdmin();
    const userAuth = { Authorization: `Bearer ${token(user)}` };
    const adminAuth = { Authorization: `Bearer ${token(admin)}` };

    const post = await BlogPost.create({
      title: 'Bài viết dinh dưỡng mẫu',
      content: 'Nội dung bài viết đủ dài để kiểm thử API blog.',
      category: 'Dinh dưỡng',
      status: 'Đã xuất bản',
      authorId: admin.id,
    });

    await request(app)
      .post(`/api/blog/${post.id}/view`)
      .send({ visitId: '11111111-1111-4111-8111-111111111111' })
      .expect(200);
    await request(app).post(`/api/blog/${post.id}/favorite`).set(userAuth).expect(200);

    await request(app).get('/api/admin/community/analytics').set(userAuth).expect(403);
    await request(app).get('/api/admin/community/analytics?from=2026-01-01&to=2026-01-07').set(adminAuth).expect(200);
    await request(app).get('/api/admin/exercises/analytics?from=2026-01-01&to=2026-01-07').set(adminAuth).expect(200);
    await request(app).get('/api/admin/blog/analytics?from=2026-01-01&to=2026-01-07').set(adminAuth).expect(200);
  });
});
