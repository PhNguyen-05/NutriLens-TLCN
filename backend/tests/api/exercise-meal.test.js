const request = require('supertest');
const app = require('../../src/app');
const ExerciseLog = require('../../src/models/ExerciseLog');
const Exercise = require('../../src/models/Exercise');
const MealLog = require('../../src/models/MealLog');
const {
  connectTestDatabase,
  clearTestDatabase,
  closeTestDatabase,
} = require('../helpers/db');
const { createTestUser } = require('../helpers/factory');
const { signAccessToken } = require('../../src/utils/jwt');

const tokenFor = (user) =>
  signAccessToken({ id: user._id.toString(), role: user.role });

beforeAll(connectTestDatabase);
afterEach(clearTestDatabase);
afterAll(closeTestDatabase);

test('TC-EXERCISE-POS-001 [Dương] tạo exercise log', async () => {
  const user = await createTestUser();
  const exercise = await Exercise.create({ name: 'Đi bộ', slug: 'di-bo-test', met: 3.5 });
  const response = await request(app)
    .post('/api/exercises/logs')
    .set('Authorization', `Bearer ${tokenFor(user)}`)
    .send({
      exerciseId: exercise._id,
      durationMinutes: 30,
      customWeightKg: 65,
    });

  expect(response.status).toBe(201);
  expect(await ExerciseLog.countDocuments()).toBe(1);
});

test.each([
  ['TC-EXERCISE-NEG-001', {}, 400],
  ['TC-EXERCISE-BOUND-001', { durationMinutes: 0 }, 400],
])('%s [Âm/Biên] dữ liệu không hợp lệ', async (_ma, body, status) => {
  const user = await createTestUser();

  await request(app)
    .post('/api/exercises/logs')
    .set('Authorization', `Bearer ${tokenFor(user)}`)
    .send(body)
    .expect(status);
});

test('TC-MEAL-POS-001 [Dương] tạo meal log', async () => {
  const user = await createTestUser();

  const response = await request(app)
    .post('/api/food/meal-logs')
    .set('Authorization', `Bearer ${tokenFor(user)}`)
    .send({
      foodSlug: 'salad-test',
      foodName: 'Salad test',
      mealType: 'lunch',
      date: '2026-06-01',
    });

  expect(response.status).toBe(201);
  expect(await MealLog.countDocuments()).toBe(1);
});

test('TC-MEAL-NEG-001 [Âm] không cho đọc/xóa log của user khác', async () => {
  const userA = await createTestUser();
  const userB = await createTestUser();

  const logB = await MealLog.create({
    userId: userB._id,
    foodSlug: 'private-food',
    foodName: 'Dữ liệu riêng',
    mealType: 'lunch',
    servingSize: 100,
    calories: 100,
    date: '2026-06-01',
  });

  const response = await request(app)
    .delete(`/api/food/meal-logs/${logB._id}`)
    .set('Authorization', `Bearer ${tokenFor(userA)}`);

  expect([403, 404]).toContain(response.status);
});

test('TC-EXERCISE-NEG-002 [Âm] thiếu token không xem được exercise logs', async () => {
  await request(app).get('/api/exercises/logs').expect(401);
});

test('TC-EXERCISE-POS-002 [Dương] GET, PATCH rồi DELETE exercise log', async () => {
  const user = await createTestUser();
  const exercise = await Exercise.create({ name: 'Chạy nhẹ', slug: 'chay-nhe-test', met: 5 });
  const token = tokenFor(user);
  const created = await request(app).post('/api/exercises/logs').set('Authorization', `Bearer ${token}`)
    .send({ exerciseId: exercise._id, durationMinutes: 20, customWeightKg: 65 }).expect(201);
  const id = created.body.log._id;
  await request(app).get('/api/exercises/logs').set('Authorization', `Bearer ${token}`).expect(200);
  await request(app).patch(`/api/exercises/logs/${id}`).set('Authorization', `Bearer ${token}`)
    .send({ durationMinutes: 25 }).expect(200);
  await request(app).delete(`/api/exercises/logs/${id}`).set('Authorization', `Bearer ${token}`).expect(200);
});

test('TC-EXERCISE-NEG-003 [Âm] không cập nhật log của user khác', async () => {
  const userA = await createTestUser();
  const userB = await createTestUser();
  const exercise = await Exercise.create({ name: 'Bơi', slug: 'boi-test', met: 6 });
  const log = await ExerciseLog.create({ userId: userB._id, exerciseId: exercise._id, exerciseName: exercise.name,
    met: 6, weightKg: 65, durationMinutes: 20, caloriesBurned: 100, date: '2026-01-01' });
  await request(app).patch(`/api/exercises/logs/${log._id}`).set('Authorization', `Bearer ${tokenFor(userA)}`)
    .send({ durationMinutes: 30 }).expect(404);
});

test('TC-MEAL-NEG-002 [Âm] thiếu token không xem được meal logs', async () => {
  await request(app).get('/api/food/meal-logs?date=2026-06-01').expect(401);
});

test('TC-MEAL-POS-002 [Dương] đọc, cập nhật rồi xóa meal log', async () => {
  const user = await createTestUser();
  const token = tokenFor(user);
  const date = '2025-01-01';
  const created = await request(app).post('/api/food/meal-logs').set('Authorization', `Bearer ${token}`)
    .send({ foodSlug: 'meal-test', foodName: 'Món test', mealType: 'lunch', date }).expect(201);
  const id = created.body.mealLog._id;
  await request(app).get(`/api/food/meal-logs?date=${date}`).set('Authorization', `Bearer ${token}`).expect(200);
  await request(app).patch(`/api/food/meal-logs/${id}`).set('Authorization', `Bearer ${token}`)
    .send({ servings: 2 }).expect(200);
  await request(app).delete(`/api/food/meal-logs/${id}`).set('Authorization', `Bearer ${token}`).expect(200);
});

test('TC-MEAL-NEG-004 [Âm] không cập nhật meal log của user khác', async () => {
  const userA = await createTestUser();
  const userB = await createTestUser();
  const log = await MealLog.create({ userId: userB._id, foodSlug: 'private', foodName: 'Riêng tư', mealType: 'lunch', date: '2025-01-01' });
  await request(app).patch(`/api/food/meal-logs/${log._id}`).set('Authorization', `Bearer ${tokenFor(userA)}`)
    .send({ servings: 2 }).expect(404);
});

test.each([
  ['TC-MEAL-NEG-003', {}, 400],
  ['TC-MEAL-BOUND-001', { foodSlug: 'x', foodName: 'Test', date: '2099-01-01', mealType: 'lunch' }, 400],
])('%s [Âm/Biên] meal payload không hợp lệ', async (_ma, body, status) => {
  const user = await createTestUser();
  await request(app).post('/api/food/meal-logs').set('Authorization', `Bearer ${tokenFor(user)}`).send(body).expect(status);
});
