const db = require('../config/db');

const ESTADOS_ACTIVOS = ['PENDIENTE_SENA', 'PENDIENTE', 'RESERVADO', 'OCUPADO', 'CONFIRMADA'];

// Obtener disponibilidad del calendario (Reservas activas y Bloqueos de mantenimiento)
exports.getDisponibilidad = async (req, res) => {
  try {
    let reservas = [];
    let bloqueos = [];
    let turnos = [];

    if (db.isPostgresConnected()) {
      const turnosRes = await db.query('SELECT * FROM turnos WHERE activo = TRUE ORDER BY id ASC');
      turnos = turnosRes.rows;

      const reservasRes = await db.query(`
        SELECT r.id, r.codigo_reserva, r.fecha_evento, r.turno_id, r.tipo_evento, r.estado,
               t.nombre AS turno_nombre, t.hora_inicio, t.hora_fin
        FROM reservas r
        JOIN turnos t ON r.turno_id = t.id
        WHERE r.estado IN ('PENDIENTE_SENA', 'PENDIENTE', 'RESERVADO', 'OCUPADO', 'CONFIRMADA')
      `);
      reservas = reservasRes.rows;

      const bloqueosRes = await db.query(`
        SELECT b.id, b.fecha, b.turno_id, b.motivo, t.nombre AS turno_nombre
        FROM bloqueos_calendario b
        LEFT JOIN turnos t ON b.turno_id = t.id
      `);
      bloqueos = bloqueosRes.rows;
    } else {
      turnos = db.memoryDb.turnos.filter(t => t.activo);
      reservas = db.memoryDb.reservas
        .filter(r => ESTADOS_ACTIVOS.includes(r.estado))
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
// Regla de negocio: NO se pueden bloquear fechas/turnos que ya tengan reservas activas previas.
exports.crearBloqueo = async (req, res) => {
  try {
    const { fecha, turno_id, motivo } = req.body;
    if (!fecha || !motivo || !String(motivo).trim()) {
      return res.status(400).json({ success: false, message: 'Fecha y motivo de bloqueo son obligatorios.' });
    }

    const fechaNorm = String(fecha).slice(0, 10);
    const turnoIdNum = turno_id !== undefined && turno_id !== null && turno_id !== ''
      ? parseInt(turno_id, 10)
      : null;

    if (turno_id !== undefined && turno_id !== null && turno_id !== '' && Number.isNaN(turnoIdNum)) {
      return res.status(400).json({ success: false, message: 'El turno seleccionado es inválido.' });
    }

    let turnoSolicitado = null;
    let reservasEnFecha = [];
    let bloqueosEnFecha = [];

    if (db.isPostgresConnected()) {
      if (turnoIdNum !== null) {
        const tRes = await db.query('SELECT * FROM turnos WHERE id = $1', [turnoIdNum]);
        if (tRes.rowCount === 0) {
          return res.status(404).json({ success: false, message: 'El turno indicado no existe.' });
        }
        turnoSolicitado = tRes.rows[0];
      }

      const resExistentes = await db.query(`
        SELECT r.id, r.codigo_reserva, r.turno_id, r.estado, t.nombre AS turno_nombre
        FROM reservas r
        JOIN turnos t ON r.turno_id = t.id
        WHERE r.fecha_evento = $1
          AND r.estado IN ('PENDIENTE_SENA', 'PENDIENTE', 'RESERVADO', 'OCUPADO', 'CONFIRMADA')
      `, [fechaNorm]);
      reservasEnFecha = resExistentes.rows;

      const bloqExistentes = await db.query(
        'SELECT * FROM bloqueos_calendario WHERE fecha = $1',
        [fechaNorm]
      );
      bloqueosEnFecha = bloqExistentes.rows;
    } else {
      if (turnoIdNum !== null) {
        turnoSolicitado = db.memoryDb.turnos.find(t => t.id === turnoIdNum) || null;
        if (!turnoSolicitado) {
          return res.status(404).json({ success: false, message: 'El turno indicado no existe.' });
        }
      }

      reservasEnFecha = db.memoryDb.reservas
        .filter(r => String(r.fecha_evento).slice(0, 10) === fechaNorm && ESTADOS_ACTIVOS.includes(r.estado))
        .map(r => {
          const t = db.memoryDb.turnos.find(tu => tu.id === r.turno_id) || {};
          return { ...r, turno_nombre: t.nombre || r.turno_nombre || '' };
        });

      bloqueosEnFecha = db.memoryDb.bloqueos_calendario.filter(
        b => String(b.fecha).slice(0, 10) === fechaNorm
      );
    }

    const esBloqueoDiaCompleto = turnoIdNum === null || (turnoSolicitado?.nombre || '').toLowerCase().includes('completa');

    const reservaConflicto = reservasEnFecha.find(r => {
      if (esBloqueoDiaCompleto) return true;
      const esReservaJornadaCompleta = (r.turno_nombre || '').toLowerCase().includes('completa');
      return r.turno_id === turnoIdNum || esReservaJornadaCompleta;
    });

    if (reservaConflicto) {
      return res.status(409).json({
        success: false,
        message: `No se puede bloquear la fecha ${fechaNorm} porque ya existe una reserva previa (${reservaConflicto.codigo_reserva} - ${reservaConflicto.turno_nombre || 'Turno reservado'}, estado ${reservaConflicto.estado}).`
      });
    }

    const bloqueoDuplicado = bloqueosEnFecha.find(b => {
      if (turnoIdNum === null) return true;
      return b.turno_id === null || b.turno_id === turnoIdNum;
    });

    if (bloqueoDuplicado) {
      return res.status(409).json({
        success: false,
        message: `La fecha ${fechaNorm} ${turnoIdNum === null ? '(o alguno de sus turnos)' : 'para ese turno'} ya posee un bloqueo vigente.`
      });
    }

    let nuevoBloqueo;
    if (db.isPostgresConnected()) {
      const sql = `
        INSERT INTO bloqueos_calendario (fecha, turno_id, motivo, usuario_id)
        VALUES ($1, $2, $3, $4)
        RETURNING *;
      `;
      const result = await db.query(sql, [fechaNorm, turnoIdNum, String(motivo).trim(), req.user ? req.user.id : null]);
      nuevoBloqueo = result.rows[0];
    } else {
      const nextId = db.memoryDb.bloqueos_calendario.reduce((max, b) => Math.max(max, b.id || 0), 0) + 1;
      nuevoBloqueo = {
        id: nextId,
        fecha: fechaNorm,
        turno_id: turnoIdNum,
        motivo: String(motivo).trim(),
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
