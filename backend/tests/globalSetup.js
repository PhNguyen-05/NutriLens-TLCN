const path = require('path');

module.exports = async function prepareMongoMemoryBinary() {
  // Chuẩn bị binary đúng một lần trước khi Jest nạp các suite.
  // Nếu mỗi suite cùng tải lần đầu, mongodb-memory-server có thể đụng file
  // .lock/.downloading trên Windows.
  process.env.MONGOMS_DOWNLOAD_DIR = process.env.MONGOMS_DOWNLOAD_DIR ||
    path.resolve(__dirname, '../.mongodb-binaries');

  const { MongoMemoryServer } = require('mongodb-memory-server');
  const server = await MongoMemoryServer.create();
  await server.stop();
};
