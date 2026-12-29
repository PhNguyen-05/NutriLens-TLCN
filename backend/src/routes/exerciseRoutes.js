const express = require('express');
const requireAuth = require('../middleware/auth');
const {
  getExercises,
  calculateCalories,
  getExerciseLogs,
  createExerciseLog,
  updateExerciseLog,
  deleteExerciseLog,
  createCustomExercise,
  deleteCustomExercise,
} = require('../controllers/exerciseController');

const router = express.Router();


router.use(requireAuth);


router.get('/', getExercises);
router.post('/calculate', calculateCalories);
router.post('/custom', createCustomExercise);
router.delete('/custom/:id', deleteCustomExercise);


router.get('/logs', getExerciseLogs);
router.post('/logs', createExerciseLog);
router.patch('/logs/:id', updateExerciseLog);
router.delete('/logs/:id', deleteExerciseLog);

module.exports = router;
