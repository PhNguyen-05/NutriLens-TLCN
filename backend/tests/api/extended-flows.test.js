jest.mock('../../src/utils/mailer', () => ({ sendOtpEmail: jest.fn().mockResolvedValue(true), sendSecurityAlertEmail: jest.fn().mockResolvedValue(true) }));
jest.mock('../../src/utils/aiService', () => ({ predictFood: jest.fn() }));

const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/models/User');
const BlogPost = require('../../src/models/BlogPost');
const { CommunityPost } = require('../../src/models/CommunityPost');
const { PostReport } = require('../../src/models/PostReport');
const Food = require('../../src/models/Food');
const Exercise = require('../../src/models/Exercise');
const UserProfile = require('../../src/models/UserProfile');
const WeightLog = require('../../src/models/WeightLog');
const AdminActionLog = require('../../src/models/AdminActionLog');
const fs = require('fs/promises');
const path = require('path');
const { predictFood } = require('../../src/utils/aiService');
const { signAccessToken } = require('../../src/utils/jwt');
const { connectTestDatabase, clearTestDatabase, closeTestDatabase } = require('../helpers/db');
const { createTestUser, createTestAdmin } = require('../helpers/factory');

const token = (user) => signAccessToken({ id: user.id, role: user.role });

beforeAll(async () => { await connectTestDatabase(); await User.init(); });
afterEach(async () => { await clearTestDatabase(); jest.clearAllMocks(); });
afterAll(closeTestDatabase);

describe('Community API', () => {
  test('TC-COM-001/002 [Dương] tạo bài, bình luận, thích rồi sửa và xóa', async () => {
    const user = await createTestUser();
    const auth = { Authorization: `Bearer ${token(user)}` };
    const created = await request(app).post('/api/community/posts').set(auth).send({ content: 'Bữa sáng đủ chất', tag: 'Kinh nghiệm dinh dưỡng' }).expect(201);
    const id = created.body.data?._id || created.body.post?._id || created.body._id;
    expect(id).toBeTruthy();
    await request(app).post(`/api/community/posts/${id}/comments`).set(auth).send({ content: 'Cảm ơn bạn!' }).expect(201);
    await request(app).post(`/api/community/posts/${id}/like`).set(auth).expect(200);
    await request(app).put(`/api/community/posts/${id}`).set(auth).send({ content: 'Bữa sáng cân bằng hơn' }).expect(200);
    await request(app).delete(`/api/community/posts/${id}`).set(auth).expect(200);
  });

  test('TC-COM-005 [Dương/Âm] user thường bị chặn; admin ẩn bài được', async () => {
    const author = await createTestUser();
    const admin = await createTestAdmin();
    const post = await CommunityPost.create({ authorId: author.id, content: 'Cần kiểm duyệt' });
    await request(app).patch(`/api/admin/community/posts/${post.id}/moderation`).set({ Authorization: `Bearer ${token(author)}` }).send({ action: 'hide' }).expect(403);
    await request(app).patch(`/api/admin/community/posts/${post.id}/moderation`).set({ Authorization: `Bearer ${token(admin)}` }).send({ action: 'hide' }).expect(200);
    expect((await CommunityPost.findById(post.id)).status).toBe('hidden');
  });

  test('TC-COM-003 [Âm/Biên] user khác không thể sửa/xóa bài; unlike đưa likeCount về 0', async () => {
    const author = await createTestUser(); const other = await createTestUser();
    const post = await CommunityPost.create({ authorId: author.id, content: 'Post của chủ' });
    const otherAuth = { Authorization: `Bearer ${token(other)}` };
    await request(app).put(`/api/community/posts/${post.id}`).set(otherAuth).send({ content: 'Chiếm bài' }).expect(403);
    await request(app).delete(`/api/community/posts/${post.id}`).set(otherAuth).expect(403);
    const ownerAuth = { Authorization: `Bearer ${token(author)}` };
    await request(app).post(`/api/community/posts/${post.id}/like`).set(ownerAuth).expect(200);
    await request(app).post(`/api/community/posts/${post.id}/like`).set(ownerAuth).expect(200);
    const saved = await CommunityPost.findById(post.id);
    expect(saved.likeCount).toBe(0);
  });

  test('TC-COM-004 [Dương/Âm] lưu report, ngăn report trùng và admin restore/keep', async () => {
    const author = await createTestUser(); const reporter = await createTestUser(); const admin = await createTestAdmin();
    const post = await CommunityPost.create({ authorId: author.id, content: 'Bài cần report' });
    const reporterAuth = { Authorization: `Bearer ${token(reporter)}` };
    const reportReason = 'Nội dung spam hoặc quảng cáo';
    await request(app).post(`/api/community/posts/${post.id}/report`).set(reporterAuth).send({ reason: reportReason }).expect(201);
    expect(await PostReport.countDocuments({ postId: post.id, reporterId: reporter.id, status: 'pending' })).toBe(1);
    const adminAuth = { Authorization: `Bearer ${token(admin)}` };
    const reportQueue = await request(app).get('/api/admin/community/posts?filter=reported').set(adminAuth).expect(200);
    expect(JSON.stringify(reportQueue.body)).toContain(post.id);
    await request(app).post(`/api/community/posts/${post.id}/report`).set(reporterAuth).send({ reason: reportReason }).expect(409);
    await request(app).patch(`/api/admin/community/posts/${post.id}/moderation`).set(adminAuth).send({ action: 'hide' }).expect(200);
    await request(app).patch(`/api/admin/community/posts/${post.id}/moderation`).set(adminAuth).send({ action: 'restore' }).expect(200);
    expect((await CommunityPost.findById(post.id)).status).toBe('published');
    await request(app).patch(`/api/admin/community/posts/${post.id}/moderation`).set(adminAuth).send({ action: 'keep' }).expect(200);
    await request(app).patch(`/api/admin/community/posts/${post.id}/moderation`).set(adminAuth).send({ action: 'unknown' }).expect(400);
  });

  test('TC-COM-007 [Dương/Âm] guest xem feed nhưng không được tạo post hoặc report', async () => {
    const post = await CommunityPost.create({ authorId: (await createTestUser()).id, content: 'Guest target' });
    const publicFeed = await request(app).get('/api/community/posts').expect(200);
    expect(publicFeed.body.posts.some((item) => item._id === post.id)).toBe(true);
    await request(app).post('/api/community/posts').send({ content: 'Guest post' }).expect(401);
    await request(app).post(`/api/community/posts/${post.id}/report`).send({ reason: 'Spam' }).expect(401);
  });
});

describe('Blog API', () => {
  test('TC-BLOG-002 [Dương] admin xuất bản rồi xóa mềm bài blog', async () => {
    const admin = await createTestAdmin();
    const auth = { Authorization: `Bearer ${token(admin)}` };
    const created = await request(app).post('/api/admin/blog').set(auth).send({ title: 'Ăn uống lành mạnh', content: 'Nội dung bài viết', category: 'Dinh dưỡng', status: 'Nháp' }).expect(201);
    const id = created.body.data._id;
    await request(app).patch(`/api/admin/blog/${id}/status`).set(auth).send({ status: 'Đã xuất bản' }).expect(200);
    expect((await request(app).get('/api/blog')).body.data.map((post) => post._id)).toContain(id);
    await request(app).delete(`/api/admin/blog/${id}`).set(auth).expect(200);
    expect((await request(app).get('/api/blog')).body.data.map((post) => post._id)).not.toContain(id);
    expect(await BlogPost.findById(id)).not.toBeNull();
  });

  test('TC-BLOG-001/003/004 [Dương/Âm] cập nhật blog và guest chỉ xem được bài đã xuất bản', async () => {
    const admin = await createTestAdmin(); const auth = { Authorization: `Bearer ${token(admin)}` };
    const draft = await request(app).post('/api/admin/blog').set(auth).send({ title: 'Bài nháp ban đầu', content: 'Nội dung đủ dài', category: 'Sức khỏe', status: 'Nháp' }).expect(201);
    const id = draft.body.data._id;
    await request(app).put(`/api/admin/blog/${id}`).set(auth).send({ title: 'Bài nháp đã sửa', content: 'Nội dung đã cập nhật đủ dài', category: 'Dinh dưỡng', status: 'Nháp' }).expect(200);
    await request(app).get(`/api/blog/${id}`).expect(404);
    const hiddenDraft = await request(app).post('/api/admin/blog').set(auth).send({ title: 'Bài sẽ ẩn', content: 'Nội dung bài ẩn đủ dài', category: 'Sức khỏe', status: 'Nháp' }).expect(201);
    await request(app).patch(`/api/admin/blog/${hiddenDraft.body.data._id}/status`).set(auth).send({ status: 'Đã ẩn' }).expect(200);
    await request(app).get(`/api/blog/${hiddenDraft.body.data._id}`).expect(404);
    await request(app).patch(`/api/admin/blog/${id}/status`).set(auth).send({ status: 'Đã xuất bản' }).expect(200);
    const published = await request(app).get(`/api/blog/${id}`).expect(200);
    expect(published.body.data.title).toBe('Bài nháp đã sửa');
  });
});

describe('Admin catalog APIs', () => {
  test('TC-ADMIN-001/002 [Dương/Âm] admin khóa/mở user có lý do và bằng chứng; user thường bị 403', async () => {
    const admin = await createTestAdmin(); const actor = await createTestUser(); const target = await createTestUser();
    const adminAuth = { Authorization: `Bearer ${token(admin)}` }; const actorAuth = { Authorization: `Bearer ${token(actor)}` };
    await request(app).patch(`/api/admin/users/${target.id}/status`).set(actorAuth).send({ status: 'locked', lockReason: 'Vi phạm quy định' }).expect(403);
    await request(app).patch(`/api/admin/users/${target.id}/status`).set(adminAuth).send({ status: 'locked', lockReason: 'Vi phạm quy định', lockDurationDays: 7 }).expect(200);
    expect((await User.findById(target.id)).status).toBe('locked');
    const unlocked = await request(app).patch(`/api/admin/users/${target.id}/status`).set(adminAuth)
      .field('status', 'active').field('unlockReason', 'Đã xác minh khiếu nại')
      .attach('evidence', Buffer.from('test-evidence'), { filename: 'proof.png', contentType: 'image/png' }).expect(200);
    expect(unlocked.body.data.status).toBe('active');
    const unlockLog = await AdminActionLog.findOne({ targetId: target.id, actionType: 'unlock_user' });
    const storedPath = path.resolve(__dirname, '../../', `.${unlockLog.evidence[0].url}`);
    await fs.unlink(storedPath);
  });

  test('TC-ADMIN-002/003/004 [Dương/Âm] CRUD trạng thái món ăn và RBAC', async () => {
    const admin = await createTestAdmin(); const user = await createTestUser();
    const adminAuth = { Authorization: `Bearer ${token(admin)}` }; const userAuth = { Authorization: `Bearer ${token(user)}` };
    await request(app).post('/api/admin/foods').set(userAuth).send({}).expect(403);
    await request(app).post('/api/admin/foods').set(adminAuth).send({ name: 'Thiếu dinh dưỡng' }).expect(400);
    const body = { name: 'Yến mạch kiểm thử', calories: 100, protein: 10, carbs: 15, fat: 0, servingSize: 100 };
    const created = await request(app).post('/api/admin/foods').set(adminAuth).send(body).expect(201);
    const id = created.body.data._id;
    await request(app).post('/api/admin/foods').set(adminAuth).send(body).expect(409);
    await request(app).put(`/api/admin/foods/${id}`).set(adminAuth).send({ ...body, name: 'Yến mạch cập nhật', calories: 120, carbs: 20 }).expect(200);
    await request(app).patch(`/api/admin/foods/${id}/status`).set(adminAuth).send({ status: 'hidden' }).expect(200);
    expect((await Food.findById(id)).status).toBe('hidden');
    await request(app).delete(`/api/admin/foods/${id}`).set(adminAuth).expect(200);
    expect(await Food.findById(id)).toBeNull();

    const group = await request(app).post('/api/admin/foods/groups').set(adminAuth).send({ name: 'Nhóm test tạm' }).expect(201);
    await request(app).put(`/api/admin/foods/groups/${group.body.data._id}`).set(adminAuth).send({ newName: 'Nhóm test đổi' }).expect(200);
    await request(app).delete(`/api/admin/foods/groups/${group.body.data._id}`).set(adminAuth).send({ targetGroup: 'Khác' }).expect(200);
  });

  test('TC-ADMIN-005/006 [Dương/Âm] CRUD trạng thái bài tập và validate MET', async () => {
    const admin = await createTestAdmin(); const auth = { Authorization: `Bearer ${token(admin)}` };
    await request(app).post('/api/admin/exercises').set(auth).send({ name: 'MET ngoài khoảng', met: 31 }).expect(400);
    const body = { name: 'Đi bộ kiểm thử', category: 'cardio', met: 4, defaultDurationMinutes: 30 };
    const created = await request(app).post('/api/admin/exercises').set(auth).send(body).expect(201);
    const id = created.body.data._id;
    await request(app).put(`/api/admin/exercises/${id}`).set(auth).send({ ...body, name: 'Đi bộ cập nhật', met: 5 }).expect(200);
    await request(app).patch(`/api/admin/exercises/${id}/status`).set(auth).send({ status: 'hidden' }).expect(200);
    expect((await Exercise.findById(id)).isActive).toBe(false);
    await request(app).delete(`/api/admin/exercises/${id}`).set(auth).expect(200);
    expect(await Exercise.findById(id)).toBeNull();
    await request(app).post('/api/admin/exercises').set(auth).send({ name: ' ', met: 5 }).expect(400);
  });
});

describe('Analytics API', () => {
  test('TC-AN-001/003 [Dương/Âm/Biên] admin food analytics trả schema và từ chối khoảng ngày sai', async () => {
    const admin = await createTestAdmin(); const auth = { Authorization: `Bearer ${token(admin)}` };
    const valid = await request(app).get('/api/admin/foods/analytics?from=2026-01-01&to=2026-01-07').set(auth).expect(200);
    expect(valid.body.summary).toHaveProperty('total');
    expect(Array.isArray(valid.body.daily)).toBe(true);
    await request(app).get('/api/admin/foods/analytics?from=2026-02-01&to=2026-01-01').set(auth).expect(400);
    await request(app).get('/api/admin/foods/analytics?from=bad&to=2026-01-01').set(auth).expect(400);
    await request(app).get('/api/admin/foods/analytics?from=2025-01-01&to=2026-01-03').set(auth).expect(400);
  });

  test('TC-AN-002 [Dương] trends trả đúng chu kỳ và chỉ dùng profile user hiện hành', async () => {
    const user = await createTestUser(); const other = await createTestUser();
    const auth = { Authorization: `Bearer ${token(user)}` };
    await UserProfile.create({ user: user.id, heightCm: 170, currentWeightKg: 65, currentWeightRecordedDate: new Date(), activityLevel: 'moderate', healthGoal: 'maintain_weight' });
    await UserProfile.create({ user: other.id, heightCm: 170, currentWeightKg: 99, currentWeightRecordedDate: new Date(), activityLevel: 'moderate', healthGoal: 'maintain_weight' });
    const response = await request(app).get('/api/profile/trends?period=7d').set(auth).expect(200);
    expect(response.body.user.id).toBe(user.id);
    expect(response.body.profile.currentWeightKg).toBe(65);
  });

  test('TC-AN-002 [Biên] trends nhận query period lạ bằng chu kỳ mặc định; guest bị chặn', async () => {
    const user = await createTestUser();
    await request(app).get('/api/profile/trends?period=not-a-period&endDate=bad').set({ Authorization: `Bearer ${token(user)}` }).expect(200);
    await request(app).get('/api/profile/trends?period=7d').expect(401);
  });
});

describe('Food scan proxy', () => {
  test('forwards valid image and maps AI connection errors to gateway failure', async () => {
    predictFood.mockResolvedValueOnce({ recognized: true, predictions: [{ slug: 'pho', confidence: 98 }] });
    const ok = await request(app).post('/api/food/scan').attach('file', Buffer.from('fake-image'), { filename: 'meal.jpg', contentType: 'image/jpeg' }).expect(200);
    expect(ok.body.recognized).toBe(true);
    expect(predictFood).toHaveBeenCalledWith(expect.any(Buffer), 'image/jpeg', 'meal.jpg');

    predictFood.mockRejectedValueOnce(new Error('AI Service không phản hồi (timeout)'));
    await request(app).post('/api/food/scan').attach('file', Buffer.from('fake-image'), { filename: 'meal.jpg', contentType: 'image/jpeg' }).expect(502);
  });

  test('rejects non-JPEG/PNG uploads before calling AI service', async () => {
    await request(app).post('/api/food/scan').attach('file', Buffer.from('x'), { filename: 'meal.webp', contentType: 'image/webp' }).expect(415);
    expect(predictFood).not.toHaveBeenCalled();
  });
});

describe('Refresh token lifecycle', () => {
  test('rotates refresh token, rejects replay, and logout revokes the active token', async () => {
    const user = await createTestUser();
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'MatKhau@123' }).expect(200);
    const oldRefreshToken = login.body.refreshToken;
    const rotated = await request(app).post('/api/auth/refresh-token').send({ refreshToken: oldRefreshToken }).expect(200);
    expect(rotated.body.refreshToken).toBeTruthy();
    await request(app).post('/api/auth/refresh-token').send({ refreshToken: oldRefreshToken }).expect(401);
    await request(app).post('/api/auth/logout').set({ Authorization: `Bearer ${rotated.body.accessToken}` }).send({ refreshToken: rotated.body.refreshToken }).expect(200);
    await request(app).post('/api/auth/refresh-token').send({ refreshToken: rotated.body.refreshToken }).expect(401);
  });
});
