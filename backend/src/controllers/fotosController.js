const db = require('../config/db');

// Asegura que la tabla fotos_carrusel exista en PostgreSQL si la BD fue creada antes de agregarla
async function ensureFotosTable() {
  if (!db.isPostgresConnected()) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS fotos_carrusel (
      id SERIAL PRIMARY KEY,
      titulo VARCHAR(150) NOT NULL,
      descripcion TEXT,
      imagen_url TEXT NOT NULL,
      orden INT NOT NULL DEFAULT 0,
      activo BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

// Obtener todas las fotos del carrusel (Público y Admin)
exports.getFotos = async (req, res) => {
  try {
    const incluirTodas = req.query.todos === 'true';
    let fotos = [];

    if (db.isPostgresConnected()) {
      await ensureFotosTable();
      let sql = 'SELECT * FROM fotos_carrusel';
      if (!incluirTodas) {
        sql += ' WHERE activo = TRUE';
      }
      sql += ' ORDER BY orden ASC, id ASC';
      const result = await db.query(sql);
      fotos = result.rows;
    } else {
      fotos = db.memoryDb.fotos_carrusel;
      if (!incluirTodas) {
        fotos = fotos.filter(f => f.activo);
      }
      fotos = [...fotos].sort((a, b) => (a.orden || 0) - (b.orden || 0));
    }

    return res.json({
      success: true,
      data: fotos
    });
  } catch (error) {
    console.error('Error al listar fotos:', error);
    return res.status(500).json({ success: false, message: 'Error al obtener fotos del carrusel.' });
  }
};

// Crear nueva foto para el carrusel (Admin)
exports.crearFoto = async (req, res) => {
  try {
    const { titulo, descripcion, imagen_url, orden } = req.body;

    if (!imagen_url) {
      return res.status(400).json({ success: false, message: 'La URL o archivo de la imagen es obligatorio.' });
    }

    let nuevaFoto;

    if (db.isPostgresConnected()) {
      await ensureFotosTable();
      const sql = `
        INSERT INTO fotos_carrusel (titulo, descripcion, imagen_url, orden, activo)
        VALUES ($1, $2, $3, $4, TRUE)
        RETURNING *;
      `;
      const result = await db.query(sql, [
        titulo || 'Predio RomaEventos',
        descripcion || '',
        imagen_url,
        parseInt(orden, 10) || 10
      ]);
      nuevaFoto = result.rows[0];
    } else {
      const nextId = db.memoryDb.fotos_carrusel.reduce((max, f) => Math.max(max, f.id || 0), 0) + 1;
      nuevaFoto = {
        id: nextId,
        titulo: titulo || 'Predio RomaEventos',
        descripcion: descripcion || '',
        imagen_url,
        orden: parseInt(orden, 10) || (db.memoryDb.fotos_carrusel.length + 1),
        activo: true,
        created_at: new Date()
      };
      db.memoryDb.fotos_carrusel.push(nuevaFoto);
    }

    return res.status(201).json({
      success: true,
      message: 'Foto subida y guardada en el carrusel exitosamente.',
      data: nuevaFoto
    });
  } catch (error) {
    console.error('Error al crear foto:', error);
    return res.status(500).json({ success: false, message: 'Error al agregar foto al carrusel.' });
  }
};

// Actualizar foto (título, descripción, activo, orden) (Admin)
exports.actualizarFoto = async (req, res) => {
  try {
    const { id } = req.params;
    const { titulo, descripcion, imagen_url, orden, activo } = req.body;

    let fotoActualizada;

    if (db.isPostgresConnected()) {
      const sql = `
        UPDATE fotos_carrusel
        SET titulo = COALESCE($1, titulo),
            descripcion = COALESCE($2, descripcion),
            imagen_url = COALESCE($3, imagen_url),
            orden = COALESCE($4, orden),
            activo = COALESCE($5, activo)
        WHERE id = $6
        RETURNING *;
      `;
      const result = await db.query(sql, [titulo, descripcion, imagen_url, orden, activo, id]);
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Foto no encontrada.' });
      }
      fotoActualizada = result.rows[0];
    } else {
      const f = db.memoryDb.fotos_carrusel.find(item => item.id === parseInt(id, 10));
      if (!f) {
        return res.status(404).json({ success: false, message: 'Foto no encontrada.' });
      }
      if (titulo !== undefined) f.titulo = titulo;
      if (descripcion !== undefined) f.descripcion = descripcion;
      if (imagen_url !== undefined) f.imagen_url = imagen_url;
      if (orden !== undefined) f.orden = parseInt(orden, 10);
      if (activo !== undefined) f.activo = activo;
      fotoActualizada = f;
    }

    return res.json({
      success: true,
      message: 'Foto actualizada correctamente.',
      data: fotoActualizada
    });
  } catch (error) {
    console.error('Error al actualizar foto:', error);
    return res.status(500).json({ success: false, message: 'Error al actualizar la foto.' });
  }
};

// Eliminar foto del carrusel (Admin)
exports.eliminarFoto = async (req, res) => {
  try {
    const { id } = req.params;

    if (db.isPostgresConnected()) {
      const result = await db.query('DELETE FROM fotos_carrusel WHERE id = $1 RETURNING id', [id]);
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Foto no encontrada.' });
      }
    } else {
      const idx = db.memoryDb.fotos_carrusel.findIndex(item => item.id === parseInt(id, 10));
      if (idx === -1) {
        return res.status(404).json({ success: false, message: 'Foto no encontrada.' });
      }
      db.memoryDb.fotos_carrusel.splice(idx, 1);
    }

    return res.json({
      success: true,
      message: 'Foto eliminada del carrusel exitosamente.'
    });
  } catch (error) {
    console.error('Error al eliminar foto:', error);
    return res.status(500).json({ success: false, message: 'Error al eliminar la foto.' });
  }
};
