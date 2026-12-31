const express = require('express');

const protect = require('../middleware/auth');
const { requireAdmin } = require('../utils/admin');
const {
  getOverview,
  listReports,
  reviewReport,
  listUsers,
  banUser
} = require('../controllers/adminController');

const router = express.Router();

router.use(protect, requireAdmin);

router.get('/overview', getOverview);
router.get('/reports', listReports);
router.patch('/reports/:id', reviewReport);
router.get('/users', listUsers);
router.patch('/users/:id/ban', banUser);

module.exports = router;
