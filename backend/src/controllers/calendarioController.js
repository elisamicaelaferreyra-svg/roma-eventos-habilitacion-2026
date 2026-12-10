const db = require('../config/db');

const ESTADOS_ACTIVOS = ['PENDIENTE_SENA', 'PENDIENTE', 'RESERVADO', 'OCUPADO', 'CONFIRMADA'];

async function ensureBloqueosSchema() {
  if (!db.isPostgresConnected()) return;
  await db.query(`
    ALTER TABLE bloqueos_calendario ADD COLUMN IF NOT EXISTS estado VARCHAR(30) NOT NULL DEFAULT 'BLOQUEADO';
    ALTER TABLE bloqueos_calendario ALTER COLUMN motivo DROP NOT NULL;
  `).catch(() => {});
}

function parseTurnoId(turno_id) {
  if (turno_id === undefined || turno_id === null || turno_id === '') {
    return { valid: true, value: null };
  }
  const num = parseInt(turno_id, 10);
  if (Number.isNaN(num)) {
    return { valid: false, value: null };
  }
  return { valid: true, value: num };
}

// Valida que fecha + turno no pisen reservas previas ni otros bloqueos vigentes
async function validarConflictoBloqueo({ fechaNorm, turnoIdNum, excludeBloqueoId = null }) {
  let turnoSolicitado = null;
  let reservasEnFecha = [];
  let bloqueosEnFecha = [];

  if (db.isPostgresConnected()) {
    await ensureBloqueosSchema();
    if (turnoIdNum !== null) {
      const tRes = await db.query('SELECT * FROM turnos WHERE id = $1', [turnoIdNum]);
      if (tRes.rowCount === 0) {
        return { status: 404, message: 'El turno indicado no existe.' };
      }
      turnoSolicitado = tRes.rows[0];
    }

    const resExistentes = await db.query(`
      SELECT r.id, r.codigo_reserva, r.turno_id, r.estado, t.nombre AS turno_nombre
      FROM reservas r
      JOIN turnos t ON r.turno_id = t.id
      WHERE r.fecha_evento::date = $1::date
        AND UPPER(TRIM(r.estado)) IN ('PENDIENTE_SENA', 'PENDIENTE', 'RESERVADO', 'OCUPADO', 'CONFIRMADA')
    `, [fechaNorm]);
    reservasEnFecha = resExistentes.rows;

    const bloqExistentes = await db.query(
      'SELECT * FROM bloqueos_calendario WHERE fecha::date = $1::date',
      [fechaNorm]
    );
    bloqueosEnFecha = bloqExistentes.rows;
  } else {
    if (turnoIdNum !== null) {
      turnoSolicitado = db.memoryDb.turnos.find(t => t.id === turnoIdNum) || null;
      if (!turnoSolicitado) {
        return { status: 404, message: 'El turno indicado no existe.' };
      }
    }

    reservasEnFecha = db.memoryDb.reservas
      .filter(r => String(r.fecha_evento).slice(0, 10) === fechaNorm && ESTADOS_ACTIVOS.includes(String(r.estado || '').trim().toUpperCase()))
      .map(r => {
        const t = db.memoryDb.turnos.find(tu => tu.id === r.turno_id) || {};
        return { ...r, turno_nombre: t.nombre || r.turno_nombre || '' };
      });

    bloqueosEnFecha = db.memoryDb.bloqueos_calendario.filter(
      b => String(b.fecha).slice(0, 10) === fechaNorm
    );
  }

  if (excludeBloqueoId !== null) {
    bloqueosEnFecha = bloqueosEnFecha.filter(b => Number(b.id) !== Number(excludeBloqueoId));
  }

  const esBloqueoDiaCompleto = turnoIdNum === null || (turnoSolicitado?.nombre || '').toLowerCase().includes('completa');

  const reservaConflicto = reservasEnFecha.find(r => {
    if (esBloqueoDiaCompleto) return true;
    const esReservaJornadaCompleta = (r.turno_nombre || '').toLowerCase().includes('completa');
    return Number(r.turno_id) === turnoIdNum || esReservaJornadaCompleta;
  });

  if (reservaConflicto) {
    return {
      status: 409,
      message: `No se puede bloquear la fecha ${fechaNorm} porque ya existe una reserva previa (${reservaConflicto.codigo_reserva} - ${reservaConflicto.turno_nombre || 'Turno reservado'}, estado ${reservaConflicto.estado}).`
    };
  }

  const bloqueoDuplicado = bloqueosEnFecha.find(b => {
    if (turnoIdNum === null) return true;
    return b.turno_id === null || Number(b.turno_id) === turnoIdNum;
  });

  if (bloqueoDuplicado) {
    return {
      status: 409,
      message: `La fecha ${fechaNorm} ${turnoIdNum === null ? '(o alguno de sus turnos)' : 'para ese turno'} ya posee un bloqueo vigente.`
    };
  }

  return null;
}

// Obtener disponibilidad del calendario (Reservas activas y Bloqueos administrativos)
exports.getDisponibilidad = async (req, res) => {
  try {
    let reservas = [];
    let bloqueos = [];
    let turnos = [];

    if (db.isPostgresConnected()) {
      await ensureBloqueosSchema();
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
        SELECT b.id, b.fecha, b.turno_id, COALESCE(NULLIF(TRIM(b.motivo), ''), 'Bloqueo administrativo') AS motivo,
               COALESCE(b.estado, 'BLOQUEADO') AS estado, b.created_at, t.nombre AS turno_nombre
        FROM bloqueos_calendario b
        LEFT JOIN turnos t ON b.turno_id = t.id
        ORDER BY b.fecha ASC, b.id ASC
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
      bloqueos = [...db.memoryDb.bloqueos_calendario]
        .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || (a.id - b.id))
        .map(b => {
          const t = db.memoryDb.turnos.find(tu => tu.id === b.turno_id) || {};
          return {
            id: b.id,
            fecha: b.fecha,
            turno_id: b.turno_id,
            motivo: b.motivo || 'Bloqueo administrativo',
            estado: b.estado || 'BLOQUEADO',
            turno_nombre: t.nombre || null,
            created_at: b.created_at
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

// Crear bloqueo manual de calendario (estado propio BLOQUEADO, sin montos ni pagos)
exports.crearBloqueo = async (req, res) => {
  try {
    const { fecha, turno_id, motivo } = req.body;
    if (!fecha || !String(fecha).trim()) {
      return res.status(400).json({ success: false, message: 'La fecha del bloqueo es obligatoria.' });
    }

    const parsedTurno = parseTurnoId(turno_id);
    if (!parsedTurno.valid) {
      return res.status(400).json({ success: false, message: 'El turno seleccionado es inválido.' });
    }

    const fechaNorm = String(fecha).slice(0, 10);
    const turnoIdNum = parsedTurno.value;
    const motivoFinal = String(motivo || '').trim() || 'Bloqueo administrativo';

    const conflicto = await validarConflictoBloqueo({ fechaNorm, turnoIdNum });
    if (conflicto) {
      return res.status(conflicto.status).json({ success: false, message: conflicto.message });
    }

    let nuevoBloqueo;
    if (db.isPostgresConnected()) {
      const sql = `
        INSERT INTO bloqueos_calendario (fecha, turno_id, motivo, estado, usuario_id)
        VALUES ($1, $2, $3, 'BLOQUEADO', $4)
        RETURNING *;
      `;
      const result = await db.query(sql, [fechaNorm, turnoIdNum, motivoFinal, req.user ? req.user.id : null]);
      const inserted = result.rows[0];
      const tRes = turnoIdNum ? await db.query('SELECT nombre FROM turnos WHERE id = $1', [turnoIdNum]) : { rows: [] };
      nuevoBloqueo = {
        ...inserted,
        estado: inserted.estado || 'BLOQUEADO',
        turno_nombre: tRes.rows[0]?.nombre || null
      };
    } else {
      const nextId = db.memoryDb.bloqueos_calendario.reduce((max, b) => Math.max(max, b.id || 0), 0) + 1;
      const turnoObj = turnoIdNum ? db.memoryDb.turnos.find(t => t.id === turnoIdNum) : null;
      const record = {
        id: nextId,
        fecha: fechaNorm,
        turno_id: turnoIdNum,
        motivo: motivoFinal,
        estado: 'BLOQUEADO',
        usuario_id: req.user ? req.user.id : 1,
        created_at: new Date()
      };
      db.memoryDb.bloqueos_calendario.push(record);
      db.saveMemoryDb();
      nuevoBloqueo = { ...record, turno_nombre: turnoObj?.nombre || null };
    }

    return res.status(201).json({
      success: true,
      message: 'Fecha bloqueada correctamente con estado Bloqueado.',
      data: nuevoBloqueo
    });
  } catch (error) {
    console.error('Error al crear bloqueo:', error);
    return res.status(500).json({ success: false, message: 'Error al registrar el bloqueo en el calendario.' });
  }
};

// Modificar fecha, turno o motivo de un bloqueo existente (Admin)
exports.actualizarBloqueo = async (req, res) => {
  try {
    const idNum = parseInt(req.params.id, 10);
    if (Number.isNaN(idNum)) {
      return res.status(400).json({ success: false, message: 'ID de bloqueo inválido.' });
    }

    const { fecha, turno_id, motivo } = req.body;
    if (!fecha || !String(fecha).trim()) {
      return res.status(400).json({ success: false, message: 'La fecha del bloqueo es obligatoria.' });
    }

    const parsedTurno = parseTurnoId(turno_id);
    if (!parsedTurno.valid) {
      return res.status(400).json({ success: false, message: 'El turno seleccionado es inválido.' });
    }

    const fechaNorm = String(fecha).slice(0, 10);
    const turnoIdNum = parsedTurno.value;
    const motivoFinal = String(motivo || '').trim() || 'Bloqueo administrativo';

    if (db.isPostgresConnected()) {
      await ensureBloqueosSchema();
      const existe = await db.query('SELECT id FROM bloqueos_calendario WHERE id = $1', [idNum]);
      if (existe.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Bloqueo no encontrado.' });
      }
    } else {
      const idx = db.memoryDb.bloqueos_calendario.findIndex(b => Number(b.id) === idNum);
      if (idx === -1) {
        return res.status(404).json({ success: false, message: 'Bloqueo no encontrado.' });
      }
    }

    const conflicto = await validarConflictoBloqueo({ fechaNorm, turnoIdNum, excludeBloqueoId: idNum });
    if (conflicto) {
      return res.status(conflicto.status).json({ success: false, message: conflicto.message });
    }

    let bloqueoActualizado;
    if (db.isPostgresConnected()) {
      const sql = `
        UPDATE bloqueos_calendario
        SET fecha = $1, turno_id = $2, motivo = $3, estado = 'BLOQUEADO'
        WHERE id = $4
        RETURNING *;
      `;
      const result = await db.query(sql, [fechaNorm, turnoIdNum, motivoFinal, idNum]);
      const updated = result.rows[0];
      const tRes = turnoIdNum ? await db.query('SELECT nombre FROM turnos WHERE id = $1', [turnoIdNum]) : { rows: [] };
      bloqueoActualizado = {
        ...updated,
        estado: updated.estado || 'BLOQUEADO',
        turno_nombre: tRes.rows[0]?.nombre || null
      };
    } else {
      const idx = db.memoryDb.bloqueos_calendario.findIndex(b => Number(b.id) === idNum);
      const turnoObj = turnoIdNum ? db.memoryDb.turnos.find(t => t.id === turnoIdNum) : null;
      db.memoryDb.bloqueos_calendario[idx] = {
        ...db.memoryDb.bloqueos_calendario[idx],
        fecha: fechaNorm,
        turno_id: turnoIdNum,
        motivo: motivoFinal,
        estado: 'BLOQUEADO'
      };
      db.saveMemoryDb();
      bloqueoActualizado = {
        ...db.memoryDb.bloqueos_calendario[idx],
        turno_nombre: turnoObj?.nombre || null
      };
    }

    return res.json({
      success: true,
      message: 'Bloqueo actualizado correctamente.',
      data: bloqueoActualizado
    });
  } catch (error) {
    console.error('Error al actualizar bloqueo:', error);
    return res.status(500).json({ success: false, message: 'Error al actualizar el bloqueo del calendario.' });
  }
};

// Eliminar / liberar bloqueo de calendario - Rol: Administrador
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

    return res.json({ success: true, message: 'Bloqueo cancelado y fecha liberada en el calendario público.' });
  } catch (error) {
    console.error('Error al eliminar bloqueo:', error);
    return res.status(500).json({ success: false, message: 'Error al eliminar el bloqueo del calendario.' });
  }
};
