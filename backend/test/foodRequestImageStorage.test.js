const { test, beforeEach, after, mock } = require('node:test');
const assert = require('node:assert/strict');
const cloudinary = require('../src/services/cloudinaryStorage');
const media = require('../src/services/mediaStorage');

const configured = mock.method(cloudinary, 'isCloudinaryConfigured', () => false);
const cloudUpload = mock.method(cloudinary, 'uploadFileToCloudinary', async () => 'https://example.com/image.jpg');
const gridUpload = mock.method(media, 'uploadBufferToGridFS', async () => ({ url: '/api/media/image' }));
const { saveFoodRequestImage } = require('../src/services/foodRequestImageStorage');

const file = { buffer: Buffer.from('image'), originalname: 'food.jpg', mimetype: 'image/jpeg' };

beforeEach(() => {
  configured.mock.resetCalls();
  cloudUpload.mock.resetCalls();
  gridUpload.mock.resetCalls();
  configured.mock.mockImplementation(() => false);
  cloudUpload.mock.mockImplementation(async () => 'https://example.com/image.jpg');
  gridUpload.mock.mockImplementation(async () => ({ url: '/api/media/image' }));
});

after(() => mock.restoreAll());

test('stores images in GridFS when Cloudinary is unavailable', async () => {
  assert.equal(await saveFoodRequestImage(file), '/api/media/image');
  assert.deepEqual(gridUpload.mock.calls[0].arguments, [file.buffer, {
    filename: file.originalname,
    contentType: file.mimetype,
    metadata: { type: 'food-request' },
  }]);
});

test('uses Cloudinary when available', async () => {
  configured.mock.mockImplementation(() => true);
  assert.equal(await saveFoodRequestImage(file), 'https://example.com/image.jpg');
  assert.equal(cloudUpload.mock.callCount(), 1);
});

test('falls back to GridFS and propagates storage failures', async () => {
  configured.mock.mockImplementation(() => true);
  cloudUpload.mock.mockImplementation(async () => { throw new Error('Cloud unavailable'); });
  const warning = mock.method(console, 'warn', () => {});
  try {
    assert.equal(await saveFoodRequestImage(file), '/api/media/image');
    gridUpload.mock.mockImplementation(async () => { throw new Error('Storage unavailable'); });
    await assert.rejects(saveFoodRequestImage(file), /Storage unavailable/);
  } finally {
    warning.mock.restore();
  }
});
