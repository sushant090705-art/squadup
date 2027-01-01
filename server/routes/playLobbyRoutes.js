const express = require('express');

const protect = require('../middleware/auth');
const { playResultScreenshots } = require('../middleware/upload');
const {
  listLobbies,
  myLobbies,
  createLobby,
  joinLobby,
  leaveLobby,
  closeLobby,
  getLobby,
  uploadResults,
  deleteResult
} = require('../controllers/playLobbyController');

const router = express.Router();

router.use(protect);

router.get('/', listLobbies);
router.get('/mine', myLobbies);
router.post('/', createLobby);
router.post('/:id/join', joinLobby);
router.post('/:id/leave', leaveLobby);
router.post('/:id/close', closeLobby);
router.get('/:id', getLobby);
router.post('/:id/results', playResultScreenshots, uploadResults);
router.delete('/:id/results/:resultId', deleteResult);

module.exports = router;
