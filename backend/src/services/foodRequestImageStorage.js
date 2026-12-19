const { uploadFileToCloudinary, isCloudinaryConfigured } = require('./cloudinaryStorage');
const { uploadBufferToGridFS } = require('./mediaStorage');

async function saveFoodRequestImage(file) {
  if (isCloudinaryConfigured()) {
    try {
      return await uploadFileToCloudinary(
        file,
        process.env.CLOUDINARY_FOOD_REQUEST_FOLDER || 'nutrilens/food-requests'
      );
    } catch (error) {
      console.warn('[saveFoodRequestImage] Không thể tải ảnh lên Cloudinary:', error.message);
    }
  }

  const upload = await uploadBufferToGridFS(file.buffer, {
    filename: file.originalname,
    contentType: file.mimetype,
    metadata: { type: 'food-request' },
  });
  return upload.url;
}

module.exports = { saveFoodRequestImage };
