const express = require('express');
const router = express.Router();
const { authenticate, isAdmin } = require('../middleware/auth');
const {
  getMemberPayments, collectPayment, collectMultiplePayments,
  reversePayment, getGameiaStatement, getLatePayments, getDashboardStats
} = require('../controllers/paymentsController');

router.use(authenticate);

router.get('/dashboard', getDashboardStats);
router.get('/late', isAdmin, getLatePayments);
router.get('/statement/:gameia_id', isAdmin, getGameiaStatement);
router.get('/member/:membership_id', getMemberPayments);

// الأدمن فقط
router.put('/collect/:payment_id', isAdmin, collectPayment);
router.put('/collect-multiple', isAdmin, collectMultiplePayments);
router.put('/reverse/:payment_id', isAdmin, reversePayment);

module.exports = router;
