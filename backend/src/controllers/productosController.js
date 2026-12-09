const db = require('../config/db');

// Listar productos adicionales (Mobiliario / Utilería)
exports.getProductos = async (req, res) => {
  try {
    const { todos } = req.query;
    let productos;

    if (db.isPostgresConnected()) {
      const sql = todos === 'true'
        ? 'SELECT * FROM productos_adicionales ORDER BY id ASC'
        : 'SELECT * FROM productos_adicionales WHERE activo = TRUE ORDER BY id ASC';
      const result = await db.query(sql);
      productos = result.rows;
    } else {
      productos = todos === 'true'
        ? db.memoryDb.productos_adicionales
        : db.memoryDb.productos_adicionales.filter(p => p.activo);
    }

    return res.json({ success: true, data: productos });
  } catch (error) {
    console.error('Error al obtener productos:', error);
    return res.status(500).json({ success: false, message: 'Error al obtener productos adicionales.' });
  }
};

// Crear nuevo producto adicional - Rol: Administrador
exports.createProducto = async (req, res) => {
  try {
    const { nombre, descripcion, precio_unitario, stock_total, imagen_url } = req.body;
    if (!nombre || precio_unitario === undefined || stock_total === undefined) {
      return res.status(400).json({ success: false, message: 'Nombre, precio unitario y stock son obligatorios.' });
    }

    let nuevoProducto;

    if (db.isPostgresConnected()) {
      const sql = `
        INSERT INTO productos_adicionales (nombre, descripcion, precio_unitario, stock_total, imagen_url, activo)
        VALUES ($1, $2, $3, $4, $5, TRUE)
        RETURNING *;
      `;
      const result = await db.query(sql, [nombre, descripcion, precio_unitario, stock_total, imagen_url]);
      nuevoProducto = result.rows[0];
    } else {
      nuevoProducto = {
        id: db.memoryDb.productos_adicionales.length + 1,
        nombre,
        descripcion,
        precio_unitario: parseFloat(precio_unitario),
        stock_total: parseInt(stock_total, 10),
        imagen_url: imagen_url || '',
        activo: true
      };
      db.memoryDb.productos_adicionales.push(nuevoProducto);
      db.saveMemoryDb();
    }

    return res.status(201).json({ success: true, message: 'Producto creado correctamente.', data: nuevoProducto });
  } catch (error) {
    console.error('Error al crear producto:', error);
    return res.status(500).json({ success: false, message: 'Error al crear producto adicional.' });
  }
};

// Actualizar producto adicional - Rol: Administrador
exports.updateProducto = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, descripcion, precio_unitario, stock_total, imagen_url, activo } = req.body;

    let productoActualizado;

    if (db.isPostgresConnected()) {
      const sql = `
        UPDATE productos_adicionales
        SET nombre = $1, descripcion = $2, precio_unitario = $3, stock_total = $4,
            imagen_url = $5, activo = COALESCE($6, activo)
        WHERE id = $7
        RETURNING *;
      `;
      const result = await db.query(sql, [nombre, descripcion, precio_unitario, stock_total, imagen_url, activo, id]);
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Producto no encontrado.' });
      }
      productoActualizado = result.rows[0];
    } else {
      const index = db.memoryDb.productos_adicionales.findIndex(p => p.id === parseInt(id, 10));
      if (index === -1) {
        return res.status(404).json({ success: false, message: 'Producto no encontrado.' });
      }
      db.memoryDb.productos_adicionales[index] = {
        ...db.memoryDb.productos_adicionales[index],
        nombre,
        descripcion,
        precio_unitario: parseFloat(precio_unitario),
        stock_total: parseInt(stock_total, 10),
        imagen_url,
        activo: activo !== undefined ? activo : db.memoryDb.productos_adicionales[index].activo
      };
      productoActualizado = db.memoryDb.productos_adicionales[index];
      db.saveMemoryDb();
    }

    return res.json({ success: true, message: 'Producto actualizado con éxito.', data: productoActualizado });
  } catch (error) {
    console.error('Error al actualizar producto:', error);
    return res.status(500).json({ success: false, message: 'Error al actualizar producto adicional.' });
  }
};
