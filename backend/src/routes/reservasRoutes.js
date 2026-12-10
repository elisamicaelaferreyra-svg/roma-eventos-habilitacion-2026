const express = require('express');
const router = express.Router();
const reservasController = require('../controllers/reservasController');
const { authMiddleware, adminOnly } = require('../middlewares/authMiddleware');

// Cliente: Crear reserva
router.post('/', reservasController.crearReserva);

// Cliente: Consultar por código único
router.get('/codigo/:codigo', reservasController.getReservaPorCodigo);

// Admin: Reportes, Estadísticas y Seguimiento de Eventos (antes de /:id para evitar colisión)
router.get('/reportes', authMiddleware, adminOnly, reservasController.getReportesReservas);
router.get('/reportes/pdf', authMiddleware, adminOnly, reservasController.descargarPdfReportes);
router.get('/estadisticas', authMiddleware, adminOnly, reservasController.getEstadisticasAnuales);
router.get('/estadisticas/pdf', authMiddleware, adminOnly, reservasController.descargarPdfEstadisticas);
router.get('/estadisticas/csv', authMiddleware, adminOnly, reservasController.descargarCsvEstadisticas);

// Descargar comprobante oficial en PDF
router.get('/:id/pdf', reservasController.descargarPdfReserva);

// Admin: Listar todas las reservas
router.get('/', authMiddleware, adminOnly, reservasController.getReservas);

// Admin: Cambiar estado (CONFIRMADA, CANCELADA, FINALIZADA)
router.put('/:id/estado', authMiddleware, adminOnly, reservasController.actualizarEstado);

// Admin: Registrar seña o pago
router.post('/:id/pagos', authMiddleware, adminOnly, reservasController.registrarPago);

module.exports = router;
