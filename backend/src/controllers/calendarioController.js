const db = require('../config/db');

// Obtener disponibilidad del calendario (Reservas activas y Bloqueos de mantenimiento)
exports.getDisponibilidad = async (req, res) => {
  try {
    const { mes, anio } = req.query; // opcional para filtrar

    let reservas = [];
    let bloqueos = [];
    let turnos = [];

    if (db.isPostgresConnected()) {
      // Obtener turnos
      const turnosRes = await db.query('SELECT * FROM turnos WHERE activo = TRUE ORDER BY id ASC');
      turnos = turnosRes.rows;

      // Obtener reservas activas (no canceladas)
      const reservasRes = await db.query(`
        SELECT r.id, r.codigo_reserva, r.fecha_evento, r.turno_id, r.tipo_evento, r.estado,
               t.nombre AS turno_nombre, t.hora_inicio, t.hora_fin
        FROM reservas r
        JOIN turnos t ON r.turno_id = t.id
        WHERE r.estado IN ('PENDIENTE_SENA', 'PENDIENTE', 'RESERVADO', 'OCUPADO', 'CONFIRMADA')
      `);
      reservas = reservasRes.rows;

      // Obtener bloqueos de calendario
      const bloqueosRes = await db.query(`
        SELECT b.id, b.fecha, b.turno_id, b.motivo, t.nombre AS turno_nombre
        FROM bloqueos_calendario b
        LEFT JOIN turnos t ON b.turno_id = t.id
      `);
      bloqueos = bloqueosRes.rows;
    } else {
      turnos = db.memoryDb.turnos.filter(t => t.activo);
      reservas = db.memoryDb.reservas
        .filter(r => ['PENDIENTE_SENA', 'PENDIENTE', 'RESERVADO', 'OCUPADO', 'CONFIRMADA'].includes(r.estado))
        .map(r => {
          const t = db.memoryDb.turnos.find(tu => tu.id === r.turno_id) || {};
          return {
            id: r.id,
            codigo_reserva: r.codigo_reserva,
            fecha_evento: r.fecha_evento,
            turno_id: r.turno_id,
            tipo_evento: r.tipo_evento,
            estado: r.estado,
            turno_nombre: t.nombre,
            hora_inicio: t.hora_inicio,
            hora_fin: t.hora_fin
          };
        });
      bloqueos = db.memoryDb.bloqueos_calendario.map(b => {
        const t = db.memoryDb.turnos.find(tu => tu.id === b.turno_id) || {};
        return {
          id: b.id,
          fecha: b.fecha,
          turno_id: b.turno_id,
          motivo: b.motivo,
          turno_nombre: t.nombre
        };
      });
    }

    return res.json({
      success: true,
      data: {
        turnos,
        reservas,
        bloqueos
      }
    });
  } catch (error) {
    console.error('Error al obtener disponibilidad del calendario:', error);
    return res.status(500).json({ success: false, message: 'Error al consultar disponibilidad del calendario.' });
  }
};

// Crear bloqueo manual de calendario - Rol: Administrador
exports.crearBloqueo = async (req, res) => {
  try {
    const { fecha, turno_id, motivo } = req.body;
    if (!fecha || !motivo) {
      return res.status(400).json({ success: false, message: 'Fecha y motivo de bloqueo son obligatorios.' });
    }

    let nuevoBloqueo;
    if (db.isPostgresConnected()) {
      const sql = `
        INSERT INTO bloqueos_calendario (fecha, turno_id, motivo, usuario_id)
        VALUES ($1, $2, $3, $4)
        RETURNING *;
      `;
      const result = await db.query(sql, [fecha, turno_id || null, motivo, req.user ? req.user.id : null]);
      nuevoBloqueo = result.rows[0];
    } else {
      nuevoBloqueo = {
        id: db.memoryDb.bloqueos_calendario.length + 1,
        fecha,
        turno_id: turno_id ? parseInt(turno_id, 10) : null,
        motivo,
        usuario_id: req.user ? req.user.id : 1,
        created_at: new Date()
      };
      db.memoryDb.bloqueos_calendario.push(nuevoBloqueo);
      db.saveMemoryDb();
    }

    return res.status(201).json({ success: true, message: 'Bloqueo registrado correctamente.', data: nuevoBloqueo });
  } catch (error) {
    console.error('Error al crear bloqueo:', error);
    return res.status(500).json({ success: false, message: 'Error al registrar el bloqueo en el calendario.' });
  }
};

// Eliminar bloqueo de calendario - Rol: Administrador
exports.eliminarBloqueo = async (req, res) => {
  try {
    const { id } = req.params;

    if (db.isPostgresConnected()) {
      const result = await db.query('DELETE FROM bloqueos_calendario WHERE id = $1', [id]);
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Bloqueo no encontrado.' });
      }
    } else {
      const index = db.memoryDb.bloqueos_calendario.findIndex(b => b.id === parseInt(id, 10));
      if (index === -1) {
        return res.status(404).json({ success: false, message: 'Bloqueo no encontrado.' });
      }
      db.memoryDb.bloqueos_calendario.splice(index, 1);
      db.saveMemoryDb();
    }

    return res.json({ success: true, message: 'Bloqueo eliminado correctamente. Fecha liberada.' });
  } catch (error) {
    console.error('Error al eliminar bloqueo:', error);
    return res.status(500).json({ success: false, message: 'Error al eliminar el bloqueo del calendario.' });
  }
};
