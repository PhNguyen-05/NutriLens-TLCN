const express = require('express');
const requireAuth = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const {
  getExerciseAnalytics,
  listExercises,
  getExerciseDetail,
  createExercise,
  updateExercise,
  updateExerciseStatus,
  deleteExercise,
} = require('../controllers/adminExerciseController');

const router = express.Router();


router.use(requireAuth, authorize('admin'));

router.get('/analytics', getExerciseAnalytics);
router.get('/', listExercises);
router.post('/', createExercise);
router.get('/:id', getExerciseDetail);
router.put('/:id', updateExercise);
router.patch('/:id/status', updateExerciseStatus);
router.delete('/:id', deleteExercise);

module.exports = router;
