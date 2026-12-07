const express = require('express');
const router = express.Router();
const calendarioController = require('../controllers/calendarioController');
const { authMiddleware, adminOnly } = require('../middlewares/authMiddleware');

router.get('/disponibilidad', calendarioController.getDisponibilidad);
router.post('/bloquear', authMiddleware, adminOnly, calendarioController.crearBloqueo);
router.delete('/bloquear/:id', authMiddleware, adminOnly, calendarioController.eliminarBloqueo);

module.exports = router;
