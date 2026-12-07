const express = require('express');
const router = express.Router();
const reservasController = require('../controllers/reservasController');
const { authMiddleware, adminOnly } = require('../middlewares/authMiddleware');

// Cliente: Crear reserva
router.post('/', reservasController.crearReserva);

// Cliente: Consultar por código único
router.get('/codigo/:codigo', reservasController.getReservaPorCodigo);

// Descargar comprobante oficial en PDF
router.get('/:id/pdf', reservasController.descargarPdfReserva);

// Admin: Listar todas las reservas
router.get('/', authMiddleware, adminOnly, reservasController.getReservas);

// Admin: Cambiar estado (CONFIRMADA, CANCELADA, FINALIZADA)
router.put('/:id/estado', authMiddleware, adminOnly, reservasController.actualizarEstado);

// Admin: Registrar seña o pago
router.post('/:id/pagos', authMiddleware, adminOnly, reservasController.registrarPago);

module.exports = router;
