jest.mock('../../src/services/mediaStorage', () => ({
  uploadBufferToGridFS: jest.fn().mockResolvedValue({ id: 'mock-media-id', url: '/api/media/mock-media-id' }),
  deleteMediaById: jest.fn().mockResolvedValue(true),
  findMediaFileById: jest.fn().mockResolvedValue(null),
  openMediaDownloadStream: jest.fn(),
}));

const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Food = require('../../src/models/Food');
const MealLog = require('../../src/models/MealLog');
const FoodRequest = require('../../src/models/FoodRequest');
const BlogPost = require('../../src/models/BlogPost');
const AdminActionLog = require('../../src/models/AdminActionLog');
const { CommunityPost } = require('../../src/models/CommunityPost');
const { PostReport } = require('../../src/models/PostReport');
const { connectTestDatabase, clearTestDatabase, closeTestDatabase } = require('../helpers/db');
const { createTestUser, createTestAdmin, createTestFood } = require('../helpers/factory');
const { signAccessToken } = require('../../src/utils/jwt');

const auth = (user) => ({ Authorization: `Bearer ${signAccessToken({ id: user.id, role: user.role })}` });

beforeAll(connectTestDatabase);
afterEach(clearTestDatabase);
afterAll(closeTestDatabase);

describe('TC-GAP-ADMIN-USER | quản lý người dùng', () => {
  test('lọc, tìm kiếm, phân trang, xem chi tiết và đọc nhật ký thao tác', async () => {
    const admin = await createTestAdmin();
    const first = await createTestUser({ fullName: 'Nguyen Alpha', email: 'alpha-gap@test.local' });
    await createTestUser({ fullName: 'Nguyen Beta', email: 'beta-gap@test.local', status: 'locked' });
    await createTestUser({ fullName: 'Other Gamma', email: 'gamma-gap@test.local' });

    const list = await request(app).get('/api/admin/users?search=Nguyen&status=active&page=1&limit=1')
      .set(auth(admin)).expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].email).toBe(first.email);
    expect(list.body.pagination).toMatchObject({ page: 1, limit: 1, total: 1, totalPages: 1 });

    await request(app).get(`/api/admin/users/${first.id}`).set(auth(admin)).expect(200)
      .expect(({ body }) => expect(body.data.email).toBe(first.email));

    await AdminActionLog.create({ adminId: admin.id, actionType: 'lock_user', targetType: 'User', targetId: first.id, reason: 'test' });
    await request(app).get('/api/admin/users/action-logs?action=lock_user&targetType=User')
      .set(auth(admin)).expect(200).expect(({ body }) => expect(body.data).toHaveLength(1));

    await request(app).get('/api/admin/users?status=invalid').set(auth(admin)).expect(400);
    await request(app).get('/api/admin/users/action-logs?action=unknown').set(auth(admin)).expect(400);
    await request(app).get('/api/admin/users').set(auth(first)).expect(403);
  });

  test('từ chối mở khóa nếu thiếu minh chứng hoặc tải tệp không được hỗ trợ', async () => {
    const admin = await createTestAdmin();
    const user = await createTestUser({ status: 'locked' });
    await request(app).patch(`/api/admin/users/${user.id}/status`).set(auth(admin))
      .field('status', 'active').field('unlockReason', 'Đã xác minh').expect(400);

    await request(app).patch(`/api/admin/users/${user.id}/status`).set(auth(admin))
      .field('status', 'active').field('unlockReason', 'Đã xác minh')
      .attach('evidence', Buffer.from('plain text'), { filename: 'proof.txt', contentType: 'text/plain' })
      .expect(400);
    expect((await User.findById(user.id)).status).toBe('locked');
  });
});

describe('TC-GAP-ADMIN-COM | danh sách và kiểm duyệt Community', () => {
  test('lọc bài có báo cáo, xem chi tiết báo cáo; chặn user và action sai', async () => {
    const admin = await createTestAdmin();
    const user = await createTestUser();
    const post = await CommunityPost.create({ authorId: user.id, content: 'Bài cần kiểm duyệt' });
    await PostReport.create({ postId: post.id, reporterId: user.id, reason: 'Lý do khác', note: 'Kiểm tra test' });

    const list = await request(app).get('/api/admin/community/posts?filter=reported&search=kiểm duyệt&page=1')
      .set(auth(admin)).expect(200);
    expect(list.body.data).toHaveLength(1);
    expect(list.body.data[0].reportDetails[0].note).toBe('Kiểm tra test');
    await request(app).get('/api/admin/community/posts').set(auth(user)).expect(403);
    await request(app).patch(`/api/admin/community/posts/${post.id}/moderation`).set(auth(user)).send({ action: 'hide' }).expect(403);
    await request(app).patch(`/api/admin/community/posts/${post.id}/moderation`).set(auth(admin)).send({ action: 'invalid' }).expect(400);
    await request(app).patch('/api/admin/community/posts/not-an-id/moderation').set(auth(admin)).send({ action: 'hide' }).expect(400);
  });
});

describe('TC-GAP-ADMIN-BLOG | cập nhật trạng thái hàng loạt và upload ảnh', () => {
  test('bulk-status cập nhật các bài hợp lệ, từ chối payload rỗng; upload ảnh sai loại bị từ chối', async () => {
    const admin = await createTestAdmin();
    const postA = await BlogPost.create({ authorId: admin.id, title: 'Blog A', content: 'Nội dung A', status: 'Nháp' });
    const postB = await BlogPost.create({ authorId: admin.id, title: 'Blog B', content: 'Nội dung B', status: 'Nháp' });

    await request(app).patch('/api/admin/blog/bulk-status').set(auth(admin))
      .send({ ids: [postA.id, postB.id], status: 'Đã xuất bản' }).expect(200);
    expect((await BlogPost.findById(postA.id)).status).toBe('Đã xuất bản');
    const list = await request(app).get('/api/admin/blog').set(auth(admin)).expect(200);
    expect(list.body.data.map((post) => post.title)).toEqual(expect.arrayContaining(['Blog A', 'Blog B']));
    await request(app).patch('/api/admin/blog/bulk-status').set(auth(admin)).send({ ids: [], status: 'Đã xuất bản' }).expect(400);
    await request(app).patch('/api/admin/blog/bulk-status').set(auth(admin)).send({ ids: [postA.id], status: 'invalid' }).expect(400);
    await request(app).post('/api/admin/blog/upload-image').set(auth(admin))
      .attach('image', Buffer.from('not image'), { filename: 'proof.gif', contentType: 'image/gif' }).expect(400);
    await request(app).post('/api/admin/blog/upload-image').set(auth(admin)).expect(400);
    const image = await request(app).post('/api/admin/blog/upload-image').set(auth(admin))
      .attach('image', Buffer.from('png test data'), { filename: 'cover.png', contentType: 'image/png' }).expect(200);
    expect(image.body.imageUrl).toMatch(/^data:image\/png;base64,/);
  });
});

describe('TC-GAP-ADMIN-FOOD | chi tiết món, tham chiếu nhật ký và upload ảnh', () => {
  test('trả chi tiết có số nhật ký, chặn xóa món đang được dùng, từ chối ảnh sai loại', async () => {
    const admin = await createTestAdmin();
    const food = await createTestFood();
    await MealLog.create({ userId: admin.id, foodSlug: food.slug, foodName: food.name, date: '2026-06-01' });

    await request(app).get(`/api/admin/foods/${food.id}`).set(auth(admin)).expect(200)
      .expect(({ body }) => expect(body.data.mealLogCount).toBe(1));
    await request(app).delete(`/api/admin/foods/${food.id}`).set(auth(admin)).expect(409)
      .expect(({ body }) => expect(body).toMatchObject({ refCount: 1, canHide: true }));
    await request(app).post('/api/admin/foods/upload-image').set(auth(admin))
      .attach('image', Buffer.from('not image'), { filename: 'proof.gif', contentType: 'image/gif' }).expect(400);
    await request(app).post('/api/admin/foods/upload-image').set(auth(admin)).expect(400);
  });

  test('lọc danh sách món theo từ khóa và nhóm, trả phân trang', async () => {
    const admin = await createTestAdmin();
    await createTestFood({ name: 'Bún cá phân trang', foodGroup: 'Món nước' });
    await createTestFood({ name: 'Bún bò phân trang', foodGroup: 'Món nước' });
    await createTestFood({ name: 'Bánh mì phân trang', foodGroup: 'Món khô' });

    const response = await request(app).get('/api/admin/foods?search=phân trang&foodGroup=Món nước&page=1&limit=1')
      .set(auth(admin)).expect(200);
    expect(response.body.data).toHaveLength(1);
    expect(response.body.pagination).toMatchObject({ page: 1, limit: 1, total: 2, totalPages: 2 });
    expect(response.body.data[0].foodGroup).toBe('Món nước');
  });
});

describe('TC-GAP-FOOD-REQUEST | yêu cầu mở lại món đã ẩn', () => {
  test('user gửi yêu cầu reopen, admin duyệt và món chuyển về active', async () => {
    const admin = await createTestAdmin();
    const user = await createTestUser();
    const food = await createTestFood({ status: 'hidden', name: 'Món cần mở lại' });
    const created = await request(app).post('/api/food/requests').set(auth(user))
      .send({ requestType: 'reopen', targetFoodSlug: food.slug, feedbackReason: 'reopen', note: 'Đề nghị mở lại món' }).expect(201);
    const requestId = created.body.request._id;
    await request(app).post(`/api/admin/food-requests/${requestId}/approve`).set(auth(admin)).send({}).expect(200);
    expect((await Food.findById(food.id)).status).toBe('active');
    const refreshed = await FoodRequest.findById(requestId);
    expect(refreshed.status).not.toBe('pending');
  });
});

describe('TC-GAP-EXERCISE | ca biên luyện tập phía User', () => {
  test('từ chối thời lượng quá 24 giờ, ngày tương lai, thiếu cân nặng và cân nặng ngoài ngưỡng', async () => {
    const user = await createTestUser();
    const exercise = await require('../../src/models/Exercise').create({
      name: 'Đi bộ kiểm thử biên', slug: 'di-bo-gap-boundary', met: 3.5,
    });
    const headers = auth(user);
    const base = { exerciseId: exercise.id, durationMinutes: 30, customWeightKg: 65 };

    await request(app).post('/api/exercises/logs').set(headers)
      .send({ ...base, durationMinutes: 1441 }).expect(400);
    await request(app).post('/api/exercises/logs').set(headers)
      .send({ ...base, date: '2099-01-01' }).expect(400);
    await request(app).post('/api/exercises/logs').set(headers)
      .send({ exerciseId: exercise.id, durationMinutes: 30 }).expect(400);
    await request(app).post('/api/exercises/logs').set(headers)
      .send({ ...base, customWeightKg: 19 }).expect(400);
    await request(app).post('/api/exercises/logs').set(headers)
      .send({ ...base, customWeightKg: 300 }).expect(201);
  });

  test('từ chối tạo bài tập cá nhân trùng tên sau khi chuẩn hóa không phân biệt hoa thường', async () => {
    const user = await createTestUser();
    const headers = auth(user);
    const body = { name: 'Yoga sáng', category: 'flexibility', met: 3.5 };
    await request(app).post('/api/exercises/custom').set(headers).send(body).expect(201);
    await request(app).post('/api/exercises/custom').set(headers)
      .send({ ...body, name: ' yoga sáng ' }).expect(400);
  });
});
