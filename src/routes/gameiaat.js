const express = require('express');
const router = express.Router();
const { authenticate, isAdmin } = require('../middleware/auth');
const {
  getAllGameiaat, getGameiaById, createGameia,
  addMember, updateGameia, deleteGameia, getAvailableTurns
} = require('../controllers/gameiaController');

router.use(authenticate);

router.get('/', getAllGameiaat);
router.get('/:id', getGameiaById);
router.get('/:id/available-turns', getAvailableTurns);

// الأدمن فقط
router.post('/', isAdmin, createGameia);
router.post('/:id/members', isAdmin, addMember);
router.put('/:id', isAdmin, updateGameia);
router.delete('/:id', isAdmin, deleteGameia);

module.exports = router;
