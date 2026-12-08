const express = require('express');
const router = express.Router();
const cajaController = require('../controllers/cajaController');
const { authMiddleware, adminOnly } = require('../middlewares/authMiddleware');

router.get('/', authMiddleware, adminOnly, cajaController.getCaja);
router.get('/pdf', authMiddleware, adminOnly, cajaController.descargarPdfCaja);
router.post('/', authMiddleware, adminOnly, cajaController.crearMovimiento);
router.delete('/:id', authMiddleware, adminOnly, cajaController.eliminarMovimiento);

module.exports = router;
