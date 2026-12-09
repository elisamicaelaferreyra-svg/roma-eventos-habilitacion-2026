const db = require('../config/db');

// Obtener todos los turnos disponibles
exports.getTurnos = async (req, res) => {
  try {
    const { todos } = req.query; // Si es admin, puede solicitar todos (activos e inactivos)
    let turnos;

    if (db.isPostgresConnected()) {
      const sql = todos === 'true' 
        ? 'SELECT * FROM turnos ORDER BY id ASC' 
        : 'SELECT * FROM turnos WHERE activo = TRUE ORDER BY id ASC';
      const result = await db.query(sql);
      turnos = result.rows;
    } else {
      turnos = todos === 'true'
        ? db.memoryDb.turnos
        : db.memoryDb.turnos.filter(t => t.activo);
    }

    return res.json({ success: true, data: turnos });
  } catch (error) {
    console.error('Error al obtener turnos:', error);
    return res.status(500).json({ success: false, message: 'Error al obtener los turnos.' });
  }
};

// Actualizar un turno (Horarios, Precios, Nombre, Activo) - Rol: Administrador
exports.updateTurno = async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, hora_inicio, hora_fin, precio_base, descripcion, activo } = req.body;

    if (!nombre || !hora_inicio || !hora_fin || precio_base === undefined) {
      return res.status(400).json({ 
        success: false, 
        message: 'Todos los campos principales (nombre, hora_inicio, hora_fin, precio_base) son obligatorios.' 
      });
    }

    let turnoActualizado;

    if (db.isPostgresConnected()) {
      const sql = `
        UPDATE turnos 
        SET nombre = $1, hora_inicio = $2, hora_fin = $3, precio_base = $4, 
            descripcion = $5, activo = COALESCE($6, activo)
        WHERE id = $7
        RETURNING *;
      `;
      const result = await db.query(sql, [nombre, hora_inicio, hora_fin, precio_base, descripcion, activo, id]);
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Turno no encontrado.' });
      }
      turnoActualizado = result.rows[0];
    } else {
      const index = db.memoryDb.turnos.findIndex(t => t.id === parseInt(id, 10));
      if (index === -1) {
        return res.status(404).json({ success: false, message: 'Turno no encontrado.' });
      }
      db.memoryDb.turnos[index] = {
        ...db.memoryDb.turnos[index],
        nombre,
        hora_inicio,
        hora_fin,
        precio_base: parseFloat(precio_base),
        descripcion,
        activo: activo !== undefined ? activo : db.memoryDb.turnos[index].activo
      };
      turnoActualizado = db.memoryDb.turnos[index];
      db.saveMemoryDb();
    }

    return res.json({
      success: true,
      message: 'Turno actualizado con éxito.',
      data: turnoActualizado
    });
  } catch (error) {
    console.error('Error al actualizar turno:', error);
    return res.status(500).json({ success: false, message: 'Error al actualizar el turno.' });
  }
};
