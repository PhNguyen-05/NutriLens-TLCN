const request = require('supertest');
const app = require('../../src/app');
const {
  connectTestDatabase,
  clearTestDatabase,
  closeTestDatabase,
} = require('../helpers/db');
const {
  createTestUser,
  createTestUserProfile,
} = require('../helpers/factory');
const { signAccessToken } = require('../../src/utils/jwt');

const tokenFor = (user) =>
  signAccessToken({ id: user._id.toString(), role: user.role });

beforeAll(connectTestDatabase);
afterEach(clearTestDatabase);
afterAll(closeTestDatabase);

test('TC-PROFILE-POS-001 [Dương] PUT hồ sơ của chính mình', async () => {
  const user = await createTestUser();
  await createTestUserProfile(user._id);

  const response = await request(app)
    .put('/api/profile')
    .set('Authorization', `Bearer ${tokenFor(user)}`)
    .send({
      fullName: user.fullName,
      email: user.email,
      dateOfBirth: '1995-01-01',
      gender: 'male',
      heightCm: 170,
      currentWeightKg: 65,
      targetWeightKg: 62,
      activityLevel: 'moderate',
      healthGoal: 'lose_weight',
    });

  expect(response.status).toBe(200);
});

test('TC-PROFILE-NEG-001 [Âm] thiếu Authorization trả 401', async () => {
  await request(app).get('/api/profile').expect(401);
});

test('TC-PROFILE-NEG-002 [Âm] IDOR không cho sửa hồ sơ người khác', async () => {
  const userA = await createTestUser();
  const userB = await createTestUser();
  await createTestUserProfile(userB._id);

  const response = await request(app)
    .put('/api/profile')
    .set('Authorization', `Bearer ${tokenFor(userA)}`)
    .send({ userId: userB._id.toString(), heightCm: 180 });

  // PUT /api/profile xác định user từ token; không truyền ID mục tiêu.
  expect(response.status).toBe(400);

  // Kiểm tra DB để bảo đảm dữ liệu của B không bị thay đổi.
  const UserProfile = require('../../src/models/UserProfile');
  const profileB = await UserProfile.findOne({ user: userB._id });
  expect(profileB.heightCm).toBe(170);
});

test.each([
  ['TC-PROFILE-NEG-003', {}, 400],
  ['TC-PROFILE-BOUND-001', { fullName: 'Test', email: 'p@example.test', dateOfBirth: '1995-01-01', gender: 'male', heightCm: 99, currentWeightKg: 65, activityLevel: 'moderate' }, 400],
  ['TC-PROFILE-BOUND-002', { fullName: 'Test', email: 'p@example.test', dateOfBirth: '1995-01-01', gender: 'male', heightCm: 170, currentWeightKg: 301, activityLevel: 'moderate' }, 400],
  ['TC-PROFILE-BOUND-003', { fullName: 'Test', email: 'p@example.test', dateOfBirth: '1995-01-01', gender: 'male', heightCm: 170, currentWeightKg: 65, targetWeightKg: 0, activityLevel: 'moderate' }, 400],
])('%s [Âm/Biên] payload hồ sơ không hợp lệ', async (_ma, body, status) => {
  const user = await createTestUser();
  await request(app).put('/api/profile').set('Authorization', `Bearer ${tokenFor(user)}`).send(body).expect(status);
});

test('TC-PROFILE-POS-002 [Dương] GET hồ sơ cá nhân', async () => {
  const user = await createTestUser();
  await createTestUserProfile(user._id);
  const response = await request(app).get('/api/profile').set('Authorization', `Bearer ${tokenFor(user)}`).expect(200);
  expect(response.body.profile).toBeTruthy();
});

test('TC-WEIGHT-POS-001 [Dương] tạo và đọc weight log của mình', async () => {
  const user = await createTestUser();
  await createTestUserProfile(user._id);
  const date = new Date().toISOString().slice(0, 10);
  const created = await request(app).post('/api/profile/weight-logs')
    .set('Authorization', `Bearer ${tokenFor(user)}`).send({ weightKg: 65, recordedDate: date }).expect(201);
  expect(created.body.weightLog.weightKg).toBe(65);
  const listed = await request(app).get('/api/profile/weight-logs')
    .set('Authorization', `Bearer ${tokenFor(user)}`).expect(200);
  expect(listed.body.weightLogs).toHaveLength(1);
});

test.each([
  ['TC-WEIGHT-NEG-001', { weightKg: 65 }, 400],
  ['TC-WEIGHT-BOUND-001', { weightKg: 19, recordedDate: new Date().toISOString().slice(0, 10) }, 400],
  ['TC-WEIGHT-BOUND-002', { weightKg: 65, recordedDate: '2099-01-01' }, 400],
])('%s [Âm/Biên] dữ liệu cân nặng không hợp lệ', async (_ma, body, status) => {
  const user = await createTestUser();
  await request(app).post('/api/profile/weight-logs').set('Authorization', `Bearer ${tokenFor(user)}`).send(body).expect(status);
});

test('TC-WEIGHT-NEG-002 [Âm] không xóa weight log của user khác', async () => {
  const WeightLog = require('../../src/models/WeightLog');
  const userA = await createTestUser();
  const userB = await createTestUser();
  const log = await WeightLog.create({ user: userB._id, weightKg: 65, recordedDate: new Date('2025-01-01') });
  await request(app).delete(`/api/profile/weight-logs/${log._id}`).set('Authorization', `Bearer ${tokenFor(userA)}`).expect(404);
});

describe('UC18 - Apply Milestone Weight API (/api/profile/apply-milestone-weight)', () => {
  test('TC-WEIGHT-MS-001 [Dương] áp dụng mốc cân nặng mới khi đã đủ chu kỳ 14 ngày', async () => {
    const user = await createTestUser();
    const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
    await createTestUserProfile(user._id, {
      currentWeightKg: 70,
      currentWeightRecordedDate: fifteenDaysAgo,
      weightBaselineSetAt: fifteenDaysAgo,
      weightBaselineKg: 70,
    });

    const res = await request(app)
      .post('/api/profile/apply-milestone-weight')
      .set('Authorization', `Bearer ${tokenFor(user)}`)
      .send({ weightKg: 68.5 })
      .expect(200);

    expect(res.body.profile.currentWeightKg).toBe(68.5);
    expect(res.body.baselineStatus.inGracePeriod).toBe(true);
    expect(res.body.baselineStatus.canReviewMilestone).toBe(false);
  });

  test('TC-WEIGHT-MS-002 [Âm] từ chối áp dụng mốc khi chưa đủ 14 ngày', async () => {
    const user = await createTestUser();
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    await createTestUserProfile(user._id, {
      currentWeightKg: 70,
      currentWeightRecordedDate: twoDaysAgo,
      weightBaselineSetAt: twoDaysAgo,
      weightBaselineKg: 70,
    });

    await request(app)
      .post('/api/profile/apply-milestone-weight')
      .set('Authorization', `Bearer ${tokenFor(user)}`)
      .send({ weightKg: 69 })
      .expect(400);
  });

  test.each([
    ['TC-WEIGHT-MS-003', { weightKg: 19 }, 400],
    ['TC-WEIGHT-MS-004', { weightKg: 301 }, 400],
  ])('%s [Biên] từ chối cân nặng mốc ngoài khoảng 20-300 kg', async (_ma, body, status) => {
    const user = await createTestUser();
    const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000);
    await createTestUserProfile(user._id, {
      currentWeightKg: 70,
      currentWeightRecordedDate: fifteenDaysAgo,
      weightBaselineSetAt: fifteenDaysAgo,
      weightBaselineKg: 70,
    });

    await request(app)
      .post('/api/profile/apply-milestone-weight')
      .set('Authorization', `Bearer ${tokenFor(user)}`)
      .send(body)
      .expect(status);
  });

  test('TC-WEIGHT-MS-005 [Âm] thiếu Authorization trả 401', async () => {
    await request(app)
      .post('/api/profile/apply-milestone-weight')
      .send({ weightKg: 68 })
      .expect(401);
  });
});
