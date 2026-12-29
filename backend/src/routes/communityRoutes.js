const express = require('express');
const multer = require('multer');
const path = require('path');
const requireAuth = require('../middleware/auth');
const { optionalAuth } = require('../middleware/auth');
const {
  createPost,
  getPosts,
  getSidebarStats,
  getMentionSuggestions,
  toggleLike,
  addComment,
  updateComment,
  deleteComment,
  updatePost,
  deletePost,
  reportPost,
} = require('../controllers/communityController');

const router = express.Router();


const postImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (_req, file, callback) => {
    const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/jfif']);
    const allowedExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.jfif', '.bmp']);
    const extension = path.extname(file.originalname || '').toLowerCase();

    if (allowedTypes.has(file.mimetype) || file.mimetype?.startsWith('image/') || allowedExtensions.has(extension)) {
      return callback(null, true);
    }
    return callback(new Error('Hình ảnh không hợp lệ. Vui lòng chọn ảnh định dạng JPG, PNG, WEBP hoặc GIF.'));
  },
});


function handleUploadError(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'Hình ảnh không hợp lệ' });
    }
    return res.status(400).json({ message: 'Hình ảnh không hợp lệ' });
  }
  if (err) {
    return res.status(400).json({ message: err.message || 'Hình ảnh không hợp lệ' });
  }
  return next();
}


router.get('/posts', optionalAuth, getPosts);


router.get('/sidebar-stats', optionalAuth, getSidebarStats);

// Gợi ý thành viên và thẻ tag khi gõ @
router.get('/mention-suggestions', optionalAuth, getMentionSuggestions);


router.post(
  '/posts',
  requireAuth,
  postImageUpload.single('image'),
  handleUploadError,
  createPost
);


router.post('/posts/:id/like', requireAuth, toggleLike);


router.post('/posts/:id/comments', requireAuth, addComment);
router.put('/posts/:postId/comments/:commentId', requireAuth, updateComment);
router.delete('/posts/:postId/comments/:commentId', requireAuth, deleteComment);


router.put(
  '/posts/:id',
  requireAuth,
  postImageUpload.single('image'),
  handleUploadError,
  updatePost
);
router.delete('/posts/:id', requireAuth, deletePost);

router.post(
  '/posts/:id/report',
  requireAuth,
  postImageUpload.single('evidenceImage'),
  handleUploadError,
  reportPost
);

module.exports = router;
