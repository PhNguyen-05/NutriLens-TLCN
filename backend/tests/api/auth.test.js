jest.mock('../../src/utils/mailer', () => ({
  sendOtpEmail: jest.fn().mockResolvedValue(true),
  sendSecurityAlertEmail: jest.fn().mockResolvedValue(true),
}));

const request = require('supertest');
const app = require('../../src/app');
const User = require('../../src/models/User');
const { hashValue } = require('../../src/utils/hash');
const { signAccessToken } = require('../../src/utils/jwt');
const {
  connectTestDatabase,
  clearTestDatabase,
  closeTestDatabase,
} = require('../helpers/db');
const { createTestUser } = require('../helpers/factory');

const tokenFor = (user) =>
  signAccessToken({ id: user._id.toString(), role: user.role });

beforeAll(async () => {
  await connectTestDatabase();
  await User.init();
});
afterEach(clearTestDatabase);
afterAll(closeTestDatabase);

describe('Auth API', () => {
  test('TC-AUTH-POS-001 [Dương] đăng nhập user hợp lệ', async () => {
    const user = await createTestUser({
      email: 'auth@example.test',
      password: await hashValue('MatKhau@123'),
    });

    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'MatKhau@123' });

    
    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('accessToken');
  });

  test.each([
    ['TC-AUTH-NEG-001', 'email không tồn tại', 'missing@example.test', 'MatKhau@123', 401],
    ['TC-AUTH-NEG-002', 'sai mật khẩu', 'auth@example.test', 'SaiMatKhau', 401],
  ])('%s [Âm] %s', async (_ma, _moTa, email, password, expectedStatus) => {
    await createTestUser({
      email: 'auth@example.test',
      password: await hashValue('MatKhau@123'),
    });

    await request(app)
      .post('/api/auth/login')
      .send({ email, password })
      .expect(expectedStatus);
  });

  test('TC-AUTH-NEG-003 [Âm] email đăng ký bị trùng trả 409', async () => {
    await createTestUser({ email: 'trung@example.test' });

    const response = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'trung@example.test',
        password: 'MatKhau@123',
        fullName: 'Người Test',
        dateOfBirth: '2000-01-01',
        healthDisclaimerAccepted: true,
      });

    expect(response.status).toBe(409);
  });

  test('TC-AUTH-BOUND-001 [Biên] token giả bị từ chối', async () => {
    await request(app)
      .get('/api/profile')
      .set('Authorization', 'Bearer token-sai')
      .expect(401);
  });

  test('TC-AUTH-POS-002 [Dương] đăng ký hợp lệ tạo user pending và trả 201', async () => {
    const response = await request(app).post('/api/auth/register').send({
      fullName: 'Người Đăng Ký', email: 'new@example.test', password: 'MatKhau@123', dateOfBirth: '2000-01-01', healthDisclaimerAccepted: true,
    });
    expect(response.status).toBe(201);
    expect(await User.findOne({ email: 'new@example.test' })).not.toBeNull();
  });

  test.each([
    ['TC-AUTH-REG-NEG-001', {}, 400],
    ['TC-AUTH-REG-NEG-002', { fullName: 'A', email: 'bad-email', password: 'MatKhau@123' }, 400],
    ['TC-AUTH-REG-NEG-003', { fullName: 'A', email: 'x@example.test', password: 'weak' }, 400],
    ['TC-AUTH-REG-BOUND-001', { fullName: 'x'.repeat(71), email: 'long@example.test', password: 'MatKhau@123' }, 400],
  ])('%s [Âm/Biên] đăng ký bị từ chối', async (_ma, body, status) => {
    await request(app).post('/api/auth/register').send(body).expect(status);
  });

  test('TC-AUTH-LOCK-001 [Âm] tài khoản bị khóa không đăng nhập được', async () => {
    await createTestUser({ email: 'locked@example.test', status: 'locked', password: await hashValue('MatKhau@123') });
    await request(app).post('/api/auth/login').send({ email: 'locked@example.test', password: 'MatKhau@123' }).expect(403);
  });
});
