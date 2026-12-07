const express = require('express');
const router = express.Router();
const turnosController = require('../controllers/turnosController');
const { authMiddleware, adminOnly } = require('../middlewares/authMiddleware');

// Público: consultar turnos disponibles
router.get('/', turnosController.getTurnos);

// Admin: modificar horario, nombre, precio de un turno
router.put('/:id', authMiddleware, adminOnly, turnosController.updateTurno);

module.exports = router;
