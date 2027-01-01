const express = require('express');

const protect = require('../middleware/auth');
const {
  listLobbies,
  myLobbies,
  createLobby,
  joinLobby,
  leaveLobby,
  closeLobby
} = require('../controllers/playLobbyController');

const router = express.Router();

router.use(protect);

router.get('/', listLobbies);
router.get('/mine', myLobbies);
router.post('/', createLobby);
router.post('/:id/join', joinLobby);
router.post('/:id/leave', leaveLobby);
router.post('/:id/close', closeLobby);

module.exports = router;
