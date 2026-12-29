const mongoose = require('mongoose');
const path = require('path');
const { randomUUID } = require('node:crypto');


process.env.MONGOMS_DOWNLOAD_DIR = process.env.MONGOMS_DOWNLOAD_DIR ||
  path.resolve(__dirname, '../../.mongodb-binaries');

const { MongoMemoryServer, MongoMemoryReplSet } = require('mongodb-memory-server');

let mongoServer = null;
let testClient = null;
let testDatabaseName = null;

function assertTestConnection() {
  const connection = mongoose.connection;
  if (!mongoServer || !testClient || connection.readyState !== 1 ||
      connection.getClient() !== testClient || connection.name !== testDatabaseName) {
    throw new Error('Refusing to clean up a connection that is not the test database');
  }
}

/**
 * Khởi tạo MongoDB trong RAM và kết nối Mongoose.
 * @param {Object} [options]
 * @param {boolean} [options.useReplicaSet=false] 
 */
async function connectTestDatabase({ useReplicaSet = false } = {}) {
  if (mongoServer || mongoose.connection.readyState !== 0) {
    throw new Error('Test database requires a disconnected Mongoose connection');
  }
  if (useReplicaSet) {
    
    mongoServer = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
  } else {
    mongoServer = await MongoMemoryServer.create();
  }

  try {
    const uri = new URL(mongoServer.getUri());
    testDatabaseName = `nutrilens_test_${randomUUID().replace(/-/g, '')}`;
    uri.pathname = `/${testDatabaseName}`;
    await mongoose.connect(uri.toString(), {
      runtimeAdapters: { os: require('node:os') },
    });
    testClient = mongoose.connection.getClient();
    assertTestConnection();

    
    await Promise.all(
      Object.values(mongoose.models).map((model) => model.syncIndexes())
    );
  } catch (error) {
    try {
      if (testClient && mongoose.connection.readyState === 1 &&
          mongoose.connection.getClient() === testClient && mongoose.connection.name === testDatabaseName) {
        await mongoose.connection.close();
      }
    } finally {
      await mongoServer.stop();
      mongoServer = null;
      testClient = null;
      testDatabaseName = null;
    }
    throw error;
  }
}


async function clearTestDatabase() {
  if (mongoose.connection.readyState !== 1) return;
  assertTestConnection();

  const collections = mongoose.connection.collections;
  const deletePromises = Object.values(collections).map((collection) =>
    collection.deleteMany({})
  );
  await Promise.all(deletePromises);
}


async function closeTestDatabase() {
  try {
    if (mongoose.connection.readyState !== 0) {
      assertTestConnection();
      await mongoose.connection.dropDatabase();
      await mongoose.connection.close();
    }
  } finally {
    if (mongoServer) await mongoServer.stop();
    mongoServer = null;
    testClient = null;
    testDatabaseName = null;
  }
}

module.exports = {
  connectTestDatabase,
  clearTestDatabase,
  closeTestDatabase,
};
