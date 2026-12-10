const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authMiddleware, adminOnly } = require('../middlewares/authMiddleware');

router.post('/login', authController.login);
router.get('/me', authMiddleware, adminOnly, authController.me);

module.exports = router;
