const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const media = require('../src/services/mediaStorage');

const VALID_ID = '65a1b2c3d4e5f67890123456';

const originalDb = mongoose.connection.db;
const originalGridFSBucketDescriptor =
  Object.getOwnPropertyDescriptor(mongoose.mongo, 'GridFSBucket');
const originalBucketName = process.env.MONGO_GRIDFS_BUCKET;

let bucketOptions;

class FakeUploadStream extends require('node:events').EventEmitter {
  constructor(id, shouldFail = false) {
    super();
    this.id = { toString: () => id };
    this.shouldFail = shouldFail;
  }

  end(buffer) {
    this.buffer = buffer;

    process.nextTick(() => {
      if (this.shouldFail) {
        this.emit('error', new Error('GridFS stream failed'));
      } else {
        this.emit('finish');
      }
    });
  }
}

function restoreGridFSBucket() {
  Object.defineProperty(
    mongoose.mongo,
    'GridFSBucket',
    originalGridFSBucketDescriptor
  );
}

function installFakeBucket(bucket) {
  const fakeDatabase = { name: 'unit-test-database' };
  mongoose.connection.db = fakeDatabase;

  Object.defineProperty(mongoose.mongo, 'GridFSBucket', {
    configurable: true,
    enumerable: true,
    writable: true,
    value: function FakeGridFSBucket(database, options) {
      assert.equal(database, fakeDatabase);
      bucketOptions = options;
      return bucket;
    },
  });
}

beforeEach(() => {
  mongoose.connection.db = null;
  restoreGridFSBucket();
  process.env.MONGO_GRIDFS_BUCKET = 'unit-test-media';
  bucketOptions = undefined;
});

afterEach(() => {
  mongoose.connection.db = originalDb;
  restoreGridFSBucket();

  if (originalBucketName === undefined) {
    delete process.env.MONGO_GRIDFS_BUCKET;
  } else {
    process.env.MONGO_GRIDFS_BUCKET = originalBucketName;
  }
});

test('requires a MongoDB connection before getting GridFS bucket', () => {
  assert.throws(
    () => media.getBucket(),
    /MongoDB/
  );
});

test('creates GridFS bucket with configured bucket name', () => {
  const fakeBucket = {};
  installFakeBucket(fakeBucket);

  assert.equal(media.getBucket(), fakeBucket);
  assert.deepEqual(bucketOptions, {
    bucketName: 'unit-test-media',
  });
});

test('parses valid media ObjectId formats', () => {
  assert.equal(
    media.getMediaObjectId(VALID_ID).toString(),
    VALID_ID
  );

  assert.equal(
    media.getMediaObjectId(`/api/media/${VALID_ID}`).toString(),
    VALID_ID
  );

  assert.equal(
    media.getMediaObjectId(
      `https://example.com/api/media/${VALID_ID}`
    ).toString(),
    VALID_ID
  );
});

test('returns null for invalid media identifiers', () => {
  assert.equal(media.getMediaObjectId('invalid-id'), null);
  assert.equal(media.getMediaObjectId(''), null);
  assert.equal(media.getMediaObjectId(null), null);
});

test('rejects upload when the supplied buffer is invalid', async () => {
  await assert.rejects(
    media.uploadBufferToGridFS('not-a-buffer'),
    (error) => error instanceof Error
  );
});

test('uploads a buffer to GridFS and returns its media URL', async () => {
  const buffer = Buffer.from('test-image');
  const stream = new FakeUploadStream(VALID_ID);

  let receivedFilename;
  let receivedOptions;

  installFakeBucket({
    openUploadStream(filename, options) {
      receivedFilename = filename;
      receivedOptions = options;
      return stream;
    },
  });

  const result = await media.uploadBufferToGridFS(buffer, {
    filename: 'meal.jpg',
    contentType: 'image/jpeg',
    metadata: { type: 'food' },
  });

  assert.deepEqual(result, {
    id: VALID_ID,
    url: `/api/media/${VALID_ID}`,
  });

  assert.equal(receivedFilename, 'meal.jpg');
  assert.deepEqual(receivedOptions, {
    contentType: 'image/jpeg',
    metadata: {
      type: 'food',
      contentType: 'image/jpeg',
    },
  });

  assert.deepEqual(stream.buffer, buffer);
});

test('propagates GridFS upload stream errors', async () => {
  const stream = new FakeUploadStream(VALID_ID, true);

  installFakeBucket({
    openUploadStream: () => stream,
  });

  await assert.rejects(
    media.uploadBufferToGridFS(Buffer.from('test')),
    /GridFS stream failed/
  );
});

test('returns false for an invalid GridFS file ID', async () => {
  assert.equal(
    await media.deleteGridFSFile('invalid-id'),
    false
  );
});

test('deletes a valid GridFS file', async () => {
  let deletedId;

  installFakeBucket({
    async delete(id) {
      deletedId = id.toString();
    },
  });

  assert.equal(await media.deleteGridFSFile(VALID_ID), true);
  assert.equal(deletedId, VALID_ID);
});
