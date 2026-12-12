const db = require('../config/db');
const {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  uploadDataUriToCloudinary
} = require('../config/cloudinary');

// Asegura que la tabla fotos_carrusel exista en PostgreSQL si la BD fue creada antes de agregarla
async function ensureFotosTable() {
  if (!db.isPostgresConnected()) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS fotos_carrusel (
      id SERIAL PRIMARY KEY,
      titulo VARCHAR(150) NOT NULL,
      etiqueta VARCHAR(50),
      descripcion TEXT,
      imagen_url TEXT NOT NULL,
      orden INT NOT NULL DEFAULT 0,
      activo BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `);
  await db.query('ALTER TABLE fotos_carrusel ADD COLUMN IF NOT EXISTS etiqueta VARCHAR(50);').catch(() => {});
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
      fotos = db.memoryDb.fotos_carrusel || [];
      if (!incluirTodas) {
        fotos = fotos.filter(f => f.activo !== false);
      }
      fotos = [...fotos].sort((a, b) => (a.orden || 0) - (b.orden || 0) || (a.id || 0) - (b.id || 0));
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
// Sube archivo a Cloudinary (secure_url) si está configurado, y guarda la URL resultante en PostgreSQL
exports.crearFoto = async (req, res) => {
  try {
    const { titulo, etiqueta, descripcion, orden } = req.body;
    let imagenFinalUrl = req.body.imagen_url ? String(req.body.imagen_url).trim() : '';
    let storageImagen = 'url';

    if (!req.file && !imagenFinalUrl) {
      return res.status(400).json({
        success: false,
        etapa: 'validacion',
        message: 'Debés seleccionar un archivo de imagen desde tu dispositivo.'
      });
    }

    // 1. Subida a Cloudinary (o fallback a Data URL si aún no hay credenciales Cloudinary)
    if (req.file) {
      if (isCloudinaryConfigured()) {
        try {
          const cloudRes = await uploadBufferToCloudinary(req.file.buffer, 'romaeventos');
          imagenFinalUrl = cloudRes.secure_url;
          storageImagen = 'cloudinary';
        } catch (cloudErr) {
          console.error('Error al subir imagen a Cloudinary:', cloudErr);
          return res.status(502).json({
            success: false,
            etapa: 'cloudinary',
            message: `Falló la subida de la imagen a Cloudinary: ${cloudErr.message || 'verificá las credenciales.'}`
          });
        }
      } else {
        const mime = req.file.mimetype || 'image/jpeg';
        imagenFinalUrl = `data:${mime};base64,${req.file.buffer.toString('base64')}`;
        storageImagen = 'base64-fallback';
      }
    } else if (imagenFinalUrl.startsWith('data:image')) {
      if (isCloudinaryConfigured()) {
        try {
          const cloudRes = await uploadDataUriToCloudinary(imagenFinalUrl, 'romaeventos');
          imagenFinalUrl = cloudRes.secure_url;
          storageImagen = 'cloudinary';
        } catch (cloudErr) {
          console.error('Error al subir DataURI a Cloudinary:', cloudErr);
          return res.status(502).json({
            success: false,
            etapa: 'cloudinary',
            message: `Falló la subida de la imagen a Cloudinary: ${cloudErr.message || 'verificá las credenciales.'}`
          });
        }
      } else {
        storageImagen = 'base64-fallback';
      }
    } else if (imagenFinalUrl.includes('res.cloudinary.com')) {
      storageImagen = 'cloudinary';
    }

    const tituloLimpio = String(titulo || 'Predio RomaEventos').trim().slice(0, 150) || 'Predio RomaEventos';
    const etiquetaLimpia = etiqueta ? String(etiqueta).trim().slice(0, 50) : null;
    const descLimpia = String(descripcion || '').trim();
    const ordenNum = parseInt(orden, 10);

    // 2. Guardado de la URL en la base de datos (PostgreSQL o respaldo JSON)
    let nuevaFoto;
    try {
      if (db.isPostgresConnected()) {
        await ensureFotosTable();
        const sql = `
          INSERT INTO fotos_carrusel (titulo, etiqueta, descripcion, imagen_url, orden, activo)
          VALUES ($1, $2, $3, $4, $5, TRUE)
          RETURNING *;
        `;
        const result = await db.query(sql, [
          tituloLimpio,
          etiquetaLimpia,
          descLimpia,
          imagenFinalUrl,
          Number.isFinite(ordenNum) ? ordenNum : 10
        ]);
        nuevaFoto = result.rows[0];
      } else {
        if (!db.memoryDb.fotos_carrusel) db.memoryDb.fotos_carrusel = [];
        const nextId = db.memoryDb.fotos_carrusel.reduce((max, f) => Math.max(max, f.id || 0), 0) + 1;
        nuevaFoto = {
          id: nextId,
          titulo: tituloLimpio,
          etiqueta: etiquetaLimpia,
          descripcion: descLimpia,
          imagen_url: imagenFinalUrl,
          orden: Number.isFinite(ordenNum) ? ordenNum : (db.memoryDb.fotos_carrusel.length + 1),
          activo: true,
          created_at: new Date()
        };
        db.memoryDb.fotos_carrusel.push(nuevaFoto);
        db.saveMemoryDb();
      }
    } catch (dbErr) {
      console.error('Error al guardar foto en base de datos:', dbErr);
      return res.status(500).json({
        success: false,
        etapa: 'database',
        message: `La imagen se procesó, pero falló la escritura en la base de datos: ${dbErr.message}`
      });
    }

    return res.status(201).json({
      success: true,
      storage_imagen: storageImagen,
      message:
        storageImagen === 'cloudinary'
          ? '¡Imagen subida a Cloudinary y guardada en la base de datos!'
          : 'Foto guardada correctamente en la base de datos.',
      data: nuevaFoto
    });
  } catch (error) {
    console.error('Error inesperado al crear foto:', error);
    return res.status(500).json({
      success: false,
      etapa: 'servidor',
      message: `Error inesperado al procesar la foto: ${error.message}`
    });
  }
};

// Actualizar foto (título, descripción, activo, orden) (Admin)
exports.actualizarFoto = async (req, res) => {
  try {
    const idNum = parseInt(req.params.id, 10);
    if (!Number.isInteger(idNum) || idNum <= 0) {
      return res.status(400).json({ success: false, message: 'ID de foto inválido.' });
    }
    const { titulo, etiqueta, descripcion, imagen_url, orden, activo } = req.body;

    const tituloFinal = titulo !== undefined ? String(titulo).trim().slice(0, 150) : null;
    const etiquetaFinal = etiqueta !== undefined ? (etiqueta ? String(etiqueta).trim().slice(0, 50) : null) : null;
    const ordenFinal = orden !== undefined && orden !== '' ? parseInt(orden, 10) : null;

    let fotoActualizada;

    if (db.isPostgresConnected()) {
      await ensureFotosTable();
      const sql = `
        UPDATE fotos_carrusel
        SET titulo = COALESCE($1, titulo),
            etiqueta = COALESCE($2, etiqueta),
            descripcion = COALESCE($3, descripcion),
            imagen_url = COALESCE($4, imagen_url),
            orden = COALESCE($5, orden),
            activo = COALESCE($6, activo)
        WHERE id = $7
        RETURNING *;
      `;
      const result = await db.query(sql, [
        tituloFinal,
        etiquetaFinal,
        descripcion !== undefined ? String(descripcion) : null,
        imagen_url !== undefined ? String(imagen_url).trim() : null,
        Number.isFinite(ordenFinal) ? ordenFinal : null,
        activo !== undefined ? Boolean(activo) : null,
        idNum
      ]);
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Foto no encontrada.' });
      }
      fotoActualizada = result.rows[0];
    } else {
      const f = (db.memoryDb.fotos_carrusel || []).find(item => item.id === idNum);
      if (!f) {
        return res.status(404).json({ success: false, message: 'Foto no encontrada.' });
      }
      if (titulo !== undefined) f.titulo = tituloFinal;
      if (etiqueta !== undefined) f.etiqueta = etiquetaFinal;
      if (descripcion !== undefined) f.descripcion = String(descripcion);
      if (imagen_url !== undefined) f.imagen_url = String(imagen_url).trim();
      if (Number.isFinite(ordenFinal)) f.orden = ordenFinal;
      if (activo !== undefined) f.activo = Boolean(activo);
      fotoActualizada = f;
      db.saveMemoryDb();
    }

    return res.json({
      success: true,
      message: 'Foto actualizada correctamente.',
      data: fotoActualizada
    });
  } catch (error) {
    console.error('[FOTOS] Error al actualizar foto en BD:', {
      code: error.code || null,
      detail: error.detail || null,
      message: error.message
    });
    return res.status(500).json({
      success: false,
      etapa: 'database',
      message: `Error al actualizar la foto en la base de datos: ${error.message}`
    });
  }
};

// Eliminar foto del carrusel (Admin)
exports.eliminarFoto = async (req, res) => {
  try {
    const idNum = parseInt(req.params.id, 10);
    if (!Number.isInteger(idNum) || idNum <= 0) {
      return res.status(400).json({ success: false, message: 'ID de foto inválido.' });
    }

    if (db.isPostgresConnected()) {
      await ensureFotosTable();
      const result = await db.query('DELETE FROM fotos_carrusel WHERE id = $1 RETURNING id', [idNum]);
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Foto no encontrada.' });
      }
    } else {
      const idx = (db.memoryDb.fotos_carrusel || []).findIndex(item => item.id === idNum);
      if (idx === -1) {
        return res.status(404).json({ success: false, message: 'Foto no encontrada.' });
      }
      db.memoryDb.fotos_carrusel.splice(idx, 1);
      db.saveMemoryDb();
    }

    return res.json({
      success: true,
      message: 'Foto eliminada del carrusel exitosamente.'
    });
  } catch (error) {
    console.error('[FOTOS] Error al eliminar foto en BD:', {
      code: error.code || null,
      detail: error.detail || null,
      message: error.message
    });
    return res.status(500).json({
      success: false,
      etapa: 'database',
      message: `Error al eliminar la foto en la base de datos: ${error.message}`
    });
  }
};
