const express = require('express');
const requireAuth = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const {
  listFoodRequests,
  getFoodRequestDetail,
  approveFoodRequest,
  rejectFoodRequest,
} = require('../controllers/adminFoodRequestController');

const router = express.Router();


router.use(requireAuth, authorize('admin'));

router.get('/', listFoodRequests);
router.get('/:id', getFoodRequestDetail);
router.post('/:id/approve', approveFoodRequest);
router.post('/:id/reject', rejectFoodRequest);

module.exports = router;
