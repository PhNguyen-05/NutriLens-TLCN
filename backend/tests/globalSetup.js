const path = require('path');

module.exports = async function prepareMongoMemoryBinary() {
  
  process.env.MONGOMS_DOWNLOAD_DIR = process.env.MONGOMS_DOWNLOAD_DIR ||
    path.resolve(__dirname, '../.mongodb-binaries');

  const { MongoMemoryServer } = require('mongodb-memory-server');
  const server = await MongoMemoryServer.create();
  await server.stop();
};
