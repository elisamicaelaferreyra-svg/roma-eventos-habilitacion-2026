const express = require('express');
const router = express.Router();
const productosController = require('../controllers/productosController');
const { authMiddleware, adminOnly } = require('../middlewares/authMiddleware');

router.get('/', productosController.getProductos);
router.post('/', authMiddleware, adminOnly, productosController.createProducto);
router.put('/:id', authMiddleware, adminOnly, productosController.updateProducto);

module.exports = router;
