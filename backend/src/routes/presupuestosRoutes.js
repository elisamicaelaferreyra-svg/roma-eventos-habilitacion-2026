const express = require('express');
const router = express.Router();
const presupuestosController = require('../controllers/presupuestosController');

// Calcular presupuesto en tiempo real
router.post('/calcular', presupuestosController.calcularPresupuesto);

// Generar y descargar presupuesto en PDF
router.post('/descargar-pdf', presupuestosController.descargarPdfPresupuesto);

module.exports = router;
