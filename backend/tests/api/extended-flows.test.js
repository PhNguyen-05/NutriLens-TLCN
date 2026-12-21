jest.mock('../../src/utils/mailer', () => ({ sendOtpEmail: jest.fn().mockResolvedValue(true), sendSecurityAlertEmail: jest.fn().mockResolvedValue(true) }));
jest.mock('../../src/utils/aiService', () => ({ predictFood: jest.fn() }));

const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/models/User');
const BlogPost = require('../../src/models/BlogPost');
const { CommunityPost } = require('../../src/models/CommunityPost');
const { predictFood } = require('../../src/utils/aiService');
const { signAccessToken } = require('../../src/utils/jwt');
const { connectTestDatabase, clearTestDatabase, closeTestDatabase } = require('../helpers/db');
const { createTestUser, createTestAdmin } = require('../helpers/factory');

const token = (user) => signAccessToken({ id: user.id, role: user.role });

beforeAll(async () => { await connectTestDatabase(); await User.init(); });
afterEach(async () => { await clearTestDatabase(); jest.clearAllMocks(); });
afterAll(closeTestDatabase);

describe('Community API', () => {
  test('user creates a post, comments, toggles like, then edits and deletes it', async () => {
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

  test('admin can hide a post; ordinary users cannot access moderation', async () => {
    const author = await createTestUser();
    const admin = await createTestAdmin();
    const post = await CommunityPost.create({ authorId: author.id, content: 'Cần kiểm duyệt' });
    await request(app).patch(`/api/admin/community/posts/${post.id}/moderation`).set({ Authorization: `Bearer ${token(author)}` }).send({ action: 'hide' }).expect(403);
    await request(app).patch(`/api/admin/community/posts/${post.id}/moderation`).set({ Authorization: `Bearer ${token(admin)}` }).send({ action: 'hide' }).expect(200);
    expect((await CommunityPost.findById(post.id)).status).toBe('hidden');
  });
});

describe('Blog API', () => {
  test('admin creates, publishes and removes an article from public listing', async () => {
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
