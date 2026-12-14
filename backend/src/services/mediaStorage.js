const mongoose = require('mongoose');

const DEFAULT_BUCKET_NAME = 'media';

function getBucket() {
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error('MongoDB chưa kết nối, không thể lưu tệp');
  }

  return new mongoose.mongo.GridFSBucket(database, {
    bucketName: process.env.MONGO_GRIDFS_BUCKET || DEFAULT_BUCKET_NAME,
  });
}

function getMediaObjectId(value) {
  const candidate = String(value || '').trim();
  const mediaPath = candidate.startsWith('http://') || candidate.startsWith('https://')
    ? new URL(candidate).pathname
    : candidate;
  const match = mediaPath.match(/\/api\/media\/([a-f\d]{24})\/?$/i) || mediaPath.match(/^([a-f\d]{24})$/i);
  return match ? new mongoose.Types.ObjectId(match[1]) : null;
}

function uploadBufferToGridFS(buffer, { filename, contentType, metadata = {} } = {}) {
  if (!Buffer.isBuffer(buffer)) {
    return Promise.reject(new Error('Tệp tải lên không có dữ liệu hợp lệ'));
  }

  const bucket = getBucket();
  const uploadStream = bucket.openUploadStream(filename || 'upload', {
    contentType: contentType || 'application/octet-stream',
    metadata: {
      ...metadata,
      contentType: contentType || 'application/octet-stream',
    },
  });

  return new Promise((resolve, reject) => {
    uploadStream.once('error', reject);
    uploadStream.once('finish', () => {
      const id = uploadStream.id.toString();
      resolve({ id, url: `/api/media/${id}` });
    });
    uploadStream.end(buffer);
  });
}

async function deleteGridFSFile(fileId) {
  if (!mongoose.Types.ObjectId.isValid(String(fileId || ''))) return false;
  await getBucket().delete(new mongoose.Types.ObjectId(String(fileId)));
  return true;
}

module.exports = { getBucket, getMediaObjectId, uploadBufferToGridFS, deleteGridFSFile };
