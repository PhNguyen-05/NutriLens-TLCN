const mongoose = require('mongoose');
const User = require('../../src/models/User');
const UserProfile = require('../../src/models/UserProfile');
const FoodRequest = require('../../src/models/FoodRequest');
const Food = require('../../src/models/Food');
const { hashValue } = require('../../src/utils/hash');

let sequenceCounter = 1;

/**
 * Tạo một User mẫu trực tiếp trong MongoDB.
 */
async function createTestUser(overrides = {}) {
  const index = sequenceCounter++;
  const plainPassword = overrides.plainPassword || 'MatKhau@123';
  const hashedPassword = overrides.password || (await hashValue(plainPassword));

  const userData = {
    email: `nguoidung${index}@nutrilens.test`,
    password: hashedPassword,
    fullName: `Người Dùng Test ${index}`,
    authProvider: 'local',
    role: 'user',
    status: 'active',
    healthDisclaimerAccepted: true,
    ...overrides,
  };
  delete userData.plainPassword;

  return User.create(userData);
}

/**
 * Tạo một Admin mẫu trực tiếp trong MongoDB.
 */
async function createTestAdmin(overrides = {}) {
  return createTestUser({
    email: `quantrivien${sequenceCounter}@nutrilens.test`,
    fullName: 'Quản Trị Viên Test',
    role: 'admin',
    ...overrides,
  });
}

/**
 * Tạo hồ sơ sức khỏe UserProfile mẫu trong MongoDB.
 */
async function createTestUserProfile(userId, overrides = {}) {
  return UserProfile.create({
    user: userId,
    heightCm: 170,
    currentWeightKg: 65,
    currentWeightRecordedDate: new Date('2026-06-01T00:00:00.000Z'),
    baselineWeightUpdatedAt: new Date('2026-06-01T00:00:00.000Z'),
    targetWeightKg: 62,
    activityLevel: 'moderate',
    healthGoal: 'lose_weight',
    ...overrides,
  });
}

/**
 * Tạo yêu cầu bổ sung món ăn FoodRequest mẫu trong MongoDB.
 */
async function createTestFoodRequest(userId, overrides = {}) {
  const index = sequenceCounter++;
  return FoodRequest.create({
    userId,
    requestType: 'addition',
    foodName: `Bún Bò Huế Test ${index}`,
    foodGroup: 'Món nước',
    servingSize: 100,
    calories: 180,
    protein: 15,
    carbs: 18,
    fat: 5,
    status: 'pending',
    ...overrides,
  });
}

/**
 * Tạo món ăn chính thức Food mẫu trong MongoDB.
 */
async function createTestFood(overrides = {}) {
  const index = sequenceCounter++;
  return Food.create({
    slug: `mon-an-test-${index}-${Date.now()}`,
    name: `Món Ăn Chính Thức ${index}`,
    foodCode: `FOD-VN-${String(index).padStart(4, '0')}`,
    servingSize: 100,
    calories: 200,
    protein: 10,
    carbs: 25,
    fat: 6,
    status: 'active',
    ...overrides,
  });
}

/**
 * Tạo đối tượng Request và Response giả của Express để gọi trực tiếp hàm Controller.
 */
function createMockHttpContext({
  body = {},
  params = {},
  query = {},
  user = null,
} = {}) {
  const mockRequest = {
    body,
    params,
    query,
    user: user || { id: new mongoose.Types.ObjectId().toString(), role: 'user' },
  };

  const mockResponse = {
    statusCode: 200,
    jsonPayload: null,
    status: jest.fn().mockImplementation(function setStatus(code) {
      this.statusCode = code;
      return this;
    }),
    json: jest.fn().mockImplementation(function setJson(payload) {
      this.jsonPayload = payload;
      return this;
    }),
  };

  return { mockRequest, mockResponse };
}

module.exports = {
  createTestUser,
  createTestAdmin,
  createTestUserProfile,
  createTestFoodRequest,
  createTestFood,
  createMockHttpContext,
};