const express = require('express');
const router = express.Router();
const backupController = require('../controllers/backupController');
const { authMiddleware, adminOnly } = require('../middlewares/authMiddleware');

router.get('/tablas', authMiddleware, adminOnly, backupController.getInfoTablas);
router.get('/exportar', authMiddleware, adminOnly, backupController.exportarBackup);
router.post('/restaurar', authMiddleware, adminOnly, backupController.restaurarBackup);

module.exports = router;
