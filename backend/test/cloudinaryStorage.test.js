const { test, beforeEach, after, mock } = require('node:test');
const assert = require('node:assert/strict');
const storage = require('../src/services/cloudinaryStorage');

const envKeys = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
];

const originalEnv = Object.fromEntries(
  envKeys.map((key) => [key, process.env[key]])
);

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const fetchMock = mock.method(globalThis, 'fetch', async () =>
  jsonResponse({ secure_url: 'https://res.cloudinary.com/demo/image/upload/test.jpg' })
);

const warnMock = mock.method(console, 'warn', () => {});

function configureCloudinary() {
  process.env.CLOUDINARY_CLOUD_NAME = 'demo';
  process.env.CLOUDINARY_API_KEY = 'test-key';
  process.env.CLOUDINARY_API_SECRET = 'test-secret';
}

beforeEach(() => {
  configureCloudinary();
  fetchMock.mock.resetCalls();
  warnMock.mock.resetCalls();

  fetchMock.mock.mockImplementation(async () =>
    jsonResponse({ secure_url: 'https://res.cloudinary.com/demo/image/upload/test.jpg' })
  );
});

after(() => {
  mock.restoreAll();

  for (const key of envKeys) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

test('detects whether Cloudinary configuration exists', () => {
  assert.equal(storage.isCloudinaryConfigured(), true);

  process.env.CLOUDINARY_API_SECRET = '';
  assert.equal(storage.isCloudinaryConfigured(), false);
});

test('rejects upload without a valid file buffer', async () => {
  await assert.rejects(
    storage.uploadFileToCloudinary({ buffer: 'not-buffer' }, 'foods')
  );

  assert.equal(fetchMock.mock.callCount(), 0);
});

test('rejects upload when Cloudinary configuration is missing', async () => {
  process.env.CLOUDINARY_API_SECRET = '';

  await assert.rejects(
    storage.uploadFileToCloudinary(
      { buffer: Buffer.from('image'), mimetype: 'image/jpeg' },
      'foods'
    ),
    /CLOUDINARY/
  );

  assert.equal(fetchMock.mock.callCount(), 0);
});

test('rejects an invalid Cloudinary cloud name', async () => {
  process.env.CLOUDINARY_CLOUD_NAME = 'invalid/name';

  await assert.rejects(
    storage.uploadFileToCloudinary(
      { buffer: Buffer.from('image'), mimetype: 'image/jpeg' },
      'foods'
    ),
    /CLOUDINARY_CLOUD_NAME/
  );
});

test('uploads an image successfully', async () => {
  const imageUrl = 'https://res.cloudinary.com/demo/image/upload/food.jpg';
  fetchMock.mock.mockImplementation(async () =>
    jsonResponse({ secure_url: imageUrl })
  );

  const result = await storage.uploadFileToCloudinary(
    {
      buffer: Buffer.from('fake-image'),
      mimetype: 'image/jpeg',
      originalname: 'meal.jpg',
    },
    'nutrilens/foods'
  );

  assert.equal(result, imageUrl);
  assert.equal(fetchMock.mock.callCount(), 1);

  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, 'https://api.cloudinary.com/v1_1/demo/image/upload');
  assert.equal(options.method, 'POST');
  assert.equal(options.body.get('folder'), 'nutrilens/foods');
  assert.equal(options.body.get('file').name, 'meal.jpg');
});

test('uploads PDF using raw resource type', async () => {
  fetchMock.mock.mockImplementation(async () =>
    jsonResponse({ secure_url: 'https://res.cloudinary.com/demo/raw/upload/doc.pdf' })
  );

  await storage.uploadFileToCloudinary(
    {
      buffer: Buffer.from('fake-pdf'),
      mimetype: 'application/pdf',
      originalname: 'document.pdf',
    },
    'documents'
  );

  const [url] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, 'https://api.cloudinary.com/v1_1/demo/raw/upload');
});

test('rejects an invalid JSON response from Cloudinary', async () => {
  fetchMock.mock.mockImplementation(async () => new Response('invalid-json'));

  await assert.rejects(
    storage.uploadFileToCloudinary(
      { buffer: Buffer.from('image'), mimetype: 'image/jpeg' },
      'foods'
    ),
    /Cloudinary/
  );
});

test('rejects an unsuccessful Cloudinary upload', async () => {
  fetchMock.mock.mockImplementation(async () =>
    jsonResponse({ error: { message: 'Upload denied' } }, 401)
  );

  await assert.rejects(
    storage.uploadFileToCloudinary(
      { buffer: Buffer.from('image'), mimetype: 'image/jpeg' },
      'foods'
    ),
    (error) => error.status === 502 && /Upload denied/.test(error.message)
  );
});

test('extracts Public ID from a Cloudinary URL', () => {
  const url = 'https://res.cloudinary.com/demo/image/upload/v123/foods/mi-quang.jpg';

  assert.equal(
    storage.extractPublicIdFromCloudinaryUrl(url),
    'foods/mi-quang'
  );
  assert.equal(
    storage.extractPublicIdFromCloudinaryUrl('https://example.com/image.jpg'),
    null
  );
  assert.equal(storage.extractPublicIdFromCloudinaryUrl(null), null);
});

test('does not delete an image when configuration or URL is invalid', async () => {
  process.env.CLOUDINARY_API_SECRET = '';
  assert.equal(
    await storage.deleteFileFromCloudinary(
      'https://res.cloudinary.com/demo/image/upload/foods/test.jpg'
    ),
    false
  );

  configureCloudinary();
  assert.equal(await storage.deleteFileFromCloudinary(''), false);
  assert.equal(
    await storage.deleteFileFromCloudinary('https://example.com/image.jpg'),
    false
  );

  assert.equal(fetchMock.mock.callCount(), 0);
});

test('deletes a Cloudinary image successfully', async () => {
  fetchMock.mock.mockImplementation(async () =>
    jsonResponse({ result: 'ok' })
  );

  const result = await storage.deleteFileFromCloudinary(
    'https://res.cloudinary.com/demo/image/upload/v123/foods/test.jpg'
  );

  assert.equal(result, true);

  const [url, options] = fetchMock.mock.calls[0].arguments;
  assert.equal(url, 'https://api.cloudinary.com/v1_1/demo/image/destroy');
  assert.equal(options.method, 'POST');
  assert.equal(options.body.get('public_id'), 'foods/test');
});

test('returns false when Cloudinary deletion fails', async () => {
  fetchMock.mock.mockImplementation(async () => {
    throw new Error('Network unavailable');
  });

  const result = await storage.deleteFileFromCloudinary(
    'https://res.cloudinary.com/demo/image/upload/foods/test.jpg'
  );

  assert.equal(result, false);
  assert.equal(warnMock.mock.callCount(), 1);
});
