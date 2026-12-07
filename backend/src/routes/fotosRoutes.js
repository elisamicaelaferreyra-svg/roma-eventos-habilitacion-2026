const express = require('express');
const router = express.Router();
const fotosController = require('../controllers/fotosController');
const { authMiddleware, adminOnly } = require('../middlewares/authMiddleware');

// Obtener fotos activas (Público) o todas (Admin)
router.get('/', fotosController.getFotos);

// Agregar foto (Admin)
router.post('/', authMiddleware, adminOnly, fotosController.crearFoto);

// Actualizar foto (Admin)
router.put('/:id', authMiddleware, adminOnly, fotosController.actualizarFoto);

// Eliminar foto (Admin)
router.delete('/:id', authMiddleware, adminOnly, fotosController.eliminarFoto);

module.exports = router;
