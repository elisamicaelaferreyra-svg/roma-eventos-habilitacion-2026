const express = require('express');
const router = express.Router();
const fotosController = require('../controllers/fotosController');
const { authMiddleware, adminOnly } = require('../middlewares/authMiddleware');
const { handleUploadImagen } = require('../middlewares/uploadMiddleware');

// Obtener fotos activas (Público) o todas (Admin)
router.get('/', fotosController.getFotos);

// Agregar foto (Admin: acepta multipart/form-data con File vía Multer o JSON con secure_url)
router.post('/', authMiddleware, adminOnly, handleUploadImagen, fotosController.crearFoto);

// Actualizar foto (Admin)
router.put('/:id', authMiddleware, adminOnly, fotosController.actualizarFoto);

// Eliminar foto (Admin)
router.delete('/:id', authMiddleware, adminOnly, fotosController.eliminarFoto);

module.exports = router;
