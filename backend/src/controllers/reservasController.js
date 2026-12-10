const db = require('../config/db');
const { generarPdfReserva, generarPdfReporteReservas } = require('../services/pdfService');

// Crear solicitud de reserva (Cliente)
exports.crearReserva = async (req, res) => {
  try {
    const {
      cliente_nombre,
      cliente_email,
      cliente_telefono,
      cliente_dni,
      fecha_evento,
      turno_id,
      tipo_evento,
      cantidad_personas,
      observaciones,
      adicionales
    } = req.body;

    if (!cliente_nombre || !cliente_email || !cliente_telefono || !cliente_dni || !fecha_evento || !turno_id || !tipo_evento) {
      return res.status(400).json({
        success: false,
        message: 'Nombre, DNI, email, teléfono, fecha de evento, turno y tipo de evento son obligatorios.'
      });
    }

    const nombreLimpio = String(cliente_nombre).trim();
    const dniLimpio = String(cliente_dni).trim();
    const emailLimpio = String(cliente_email).trim();
    const telLimpio = String(cliente_telefono).trim();
    const telDigitos = telLimpio.replace(/\D/g, '');

    if (nombreLimpio.length < 3 || !/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s'.-]+$/.test(nombreLimpio)) {
      return res.status(400).json({
        success: false,
        message: 'Nombre y apellido inválido: debe contener solo letras (mínimo 3 caracteres).'
      });
    }

    if (!/^\d{7,8}$/.test(dniLimpio) || /^(\d)\1+$/.test(dniLimpio)) {
      return res.status(400).json({
        success: false,
        message: 'DNI inválido: debe contener exactamente 7 u 8 dígitos numéricos.'
      });
    }

    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(emailLimpio)) {
      return res.status(400).json({
        success: false,
        message: 'Correo electrónico inválido. Verificá el formato (ej. usuario@dominio.com).'
      });
    }

    if (/[a-zA-Z]/.test(telLimpio) || telDigitos.length < 10 || telDigitos.length > 13 || /^(\d)\1+$/.test(telDigitos)) {
      return res.status(400).json({
        success: false,
        message: 'Teléfono / WhatsApp inválido: ingresá solo números válidos (entre 10 y 13 dígitos, sin letras).'
      });
    }

    // 1. Obtener información del turno y adicionales primero
    let turno;
    let productosDb;

    if (db.isPostgresConnected()) {
      const tRes = await db.query('SELECT * FROM turnos WHERE id = $1', [turno_id]);
      turno = tRes.rows[0];
      const pRes = await db.query('SELECT * FROM productos_adicionales');
      productosDb = pRes.rows;
    } else {
      turno = db.memoryDb.turnos.find(t => t.id === parseInt(turno_id, 10));
      productosDb = db.memoryDb.productos_adicionales;
    }

    if (!turno) {
      return res.status(404).json({ success: false, message: 'Turno no encontrado.' });
    }

    const fechaNorm = String(fecha_evento).slice(0, 10);
    const turnoIdNum = parseInt(turno_id, 10);
    const esJornadaCompleta = String(turno.nombre || '').toLowerCase().includes('completa');

    // 2. Validar que la fecha y turno no estén ya reservados o bloqueados (incluyendo cruce con Jornada Completa)
    if (db.isPostgresConnected()) {
      const checkRes = await db.query(`
        SELECT r.id, r.turno_id, t.nombre AS turno_nombre
        FROM reservas r
        JOIN turnos t ON r.turno_id = t.id
        WHERE r.fecha_evento = $1 AND r.estado IN ('PENDIENTE_SENA', 'PENDIENTE', 'RESERVADO', 'OCUPADO', 'CONFIRMADA')
      `, [fechaNorm]);

      const conflictoRes = checkRes.rows.find(r => {
        if (esJornadaCompleta) return true;
        return r.turno_id === turnoIdNum || String(r.turno_nombre || '').toLowerCase().includes('completa');
      });

      if (conflictoRes) {
        return res.status(409).json({
          success: false,
          message: 'El turno seleccionado para esa fecha ya se encuentra reservado o se superpone con Jornada Completa.'
        });
      }

      const checkBloq = await db.query(`
        SELECT b.id, b.turno_id, t.nombre AS turno_nombre
        FROM bloqueos_calendario b
        LEFT JOIN turnos t ON b.turno_id = t.id
        WHERE b.fecha = $1
      `, [fechaNorm]);

      const conflictoBloq = checkBloq.rows.find(b => {
        if (esJornadaCompleta) return true;
        return b.turno_id === null || b.turno_id === turnoIdNum || String(b.turno_nombre || '').toLowerCase().includes('completa');
      });

      if (conflictoBloq) {
        return res.status(409).json({
          success: false,
          message: 'La fecha o turno seleccionado se encuentra temporalmente bloqueado por mantenimiento.'
        });
      }
    } else {
      const reservasFecha = db.memoryDb.reservas
        .filter(r => String(r.fecha_evento).slice(0, 10) === fechaNorm && ['PENDIENTE_SENA', 'PENDIENTE', 'RESERVADO', 'OCUPADO', 'CONFIRMADA'].includes(r.estado))
        .map(r => {
          const t = db.memoryDb.turnos.find(tu => tu.id === r.turno_id) || {};
          return { ...r, turno_nombre: t.nombre || r.turno_nombre || '' };
        });

      const conflictoRes = reservasFecha.find(r => {
        if (esJornadaCompleta) return true;
        return r.turno_id === turnoIdNum || String(r.turno_nombre || '').toLowerCase().includes('completa');
      });

      if (conflictoRes) {
        return res.status(409).json({
          success: false,
          message: 'El turno seleccionado para esa fecha ya se encuentra reservado o se superpone con Jornada Completa.'
        });
      }

      const bloqueosFecha = db.memoryDb.bloqueos_calendario
        .filter(b => String(b.fecha).slice(0, 10) === fechaNorm)
        .map(b => {
          const t = db.memoryDb.turnos.find(tu => tu.id === b.turno_id) || {};
          return { ...b, turno_nombre: t.nombre || '' };
        });

      const conflictoBloq = bloqueosFecha.find(b => {
        if (esJornadaCompleta) return true;
        return b.turno_id === null || b.turno_id === turnoIdNum || String(b.turno_nombre || '').toLowerCase().includes('completa');
      });

      if (conflictoBloq) {
        return res.status(409).json({
          success: false,
          message: 'El turno o fecha se encuentra bloqueado por mantenimiento.'
        });
      }
    }

    const total_quincho = parseFloat(turno.precio_base);
    let total_adicionales = 0;
    const desglose_adicionales = [];

    if (adicionales && Array.isArray(adicionales)) {
      for (const item of adicionales) {
        const prod = productosDb.find(p => p.id === parseInt(item.producto_id, 10));
        const cantidad = parseInt(item.cantidad, 10) || 0;
        if (prod && cantidad > 0) {
          const precio_unitario = parseFloat(prod.precio_unitario);
          const subtotal = cantidad * precio_unitario;
          total_adicionales += subtotal;
          desglose_adicionales.push({
            producto_id: prod.id,
            nombre: prod.nombre,
            cantidad,
            precio_unitario,
            subtotal
          });
        }
      }
    }

    const total_general = total_quincho + total_adicionales;
    const monto_sena = Math.round(total_general * 0.30); // 30% de seña para confirmar
    const codigo_reserva = `RES-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    let nuevaReserva;

    if (db.isPostgresConnected()) {
      // Registrar usuario si no existe
      let usuarioId = null;
      const userRes = await db.query('SELECT id FROM usuarios WHERE email = $1', [cliente_email]);
      if (userRes.rowCount > 0) {
        usuarioId = userRes.rows[0].id;
      } else {
        const newUser = await db.query(`
          INSERT INTO usuarios (nombre, email, password_hash, telefono, dni, rol)
          VALUES ($1, $2, 'SIN_ACCESO', $3, $4, 'CLIENTE')
          RETURNING id;
        `, [cliente_nombre, cliente_email, cliente_telefono, cliente_dni]);
        usuarioId = newUser.rows[0].id;
      }

      // Insertar reserva
      const resSql = `
        INSERT INTO reservas 
        (codigo_reserva, usuario_id, turno_id, fecha_evento, tipo_evento, cantidad_personas, total_quincho, total_adicionales, total_general, monto_sena, estado, observaciones)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'PENDIENTE', $11)
        RETURNING *;
      `;
      const resInsert = await db.query(resSql, [
        codigo_reserva,
        usuarioId,
        turno.id,
        fecha_evento,
        tipo_evento,
        parseInt(cantidad_personas, 10) || 20,
        total_quincho,
        total_adicionales,
        total_general,
        0.00, // aún no abonó
        observaciones || ''
      ]);

      nuevaReserva = resInsert.rows[0];
      nuevaReserva.cliente_nombre = cliente_nombre;
      nuevaReserva.cliente_email = cliente_email;
      nuevaReserva.cliente_telefono = cliente_telefono;
      nuevaReserva.turno_nombre = turno.nombre;

      // Insertar detalle de adicionales
      for (const item of desglose_adicionales) {
        await db.query(`
          INSERT INTO detalle_reserva_adicionales (reserva_id, producto_id, cantidad, precio_unitario_historico, subtotal)
          VALUES ($1, $2, $3, $4, $5)
        `, [nuevaReserva.id, item.producto_id, item.cantidad, item.precio_unitario, item.subtotal]);
      }
      nuevaReserva.adicionales = desglose_adicionales;
    } else {
      nuevaReserva = {
        id: db.memoryDb.reservas.length + 1,
        codigo_reserva,
        usuario_id: null,
        cliente_nombre,
        cliente_email,
        cliente_telefono,
        turno_id: turno.id,
        turno_nombre: turno.nombre,
        fecha_evento,
        tipo_evento,
        cantidad_personas: parseInt(cantidad_personas, 10) || 20,
        total_quincho,
        total_adicionales,
        total_general,
        monto_sena: 0.00,
        estado: 'PENDIENTE',
        observaciones: observaciones || '',
        adicionales: desglose_adicionales,
        created_at: new Date()
      };
      db.memoryDb.reservas.push(nuevaReserva);
      db.saveMemoryDb();
    }

    return res.status(201).json({
      success: true,
      message: 'Solicitud de reserva registrada con éxito. Se asignó el código: ' + codigo_reserva,
      data: nuevaReserva
    });
  } catch (error) {
    console.error('Error al crear reserva:', error);
    return res.status(500).json({ success: false, message: 'Error interno al registrar la reserva.' });
  }
};

// Consultar reserva por código único (Cliente / Público)
exports.getReservaPorCodigo = async (req, res) => {
  try {
    const { codigo } = req.params;
    let reserva;

    if (db.isPostgresConnected()) {
      const sql = `
        SELECT r.*, u.nombre AS cliente_nombre, u.email AS cliente_email, u.telefono AS cliente_telefono,
               t.nombre AS turno_nombre, t.hora_inicio, t.hora_fin
        FROM reservas r
        LEFT JOIN usuarios u ON r.usuario_id = u.id
        JOIN turnos t ON r.turno_id = t.id
        WHERE r.codigo_reserva = $1;
      `;
      const result = await db.query(sql, [codigo]);
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'No se encontró ninguna reserva con ese código.' });
      }
      reserva = result.rows[0];

      // Obtener detalle de adicionales
      const detRes = await db.query(`
        SELECT d.*, p.nombre AS producto_nombre
        FROM detalle_reserva_adicionales d
        JOIN productos_adicionales p ON d.producto_id = p.id
        WHERE d.reserva_id = $1;
      `, [reserva.id]);
      reserva.adicionales = detRes.rows;
    } else {
      reserva = db.memoryDb.reservas.find(r => r.codigo_reserva.toUpperCase() === codigo.toUpperCase());
      if (!reserva) {
        return res.status(404).json({ success: false, message: 'No se encontró ninguna reserva con ese código.' });
      }
      const t = db.memoryDb.turnos.find(tu => tu.id === reserva.turno_id) || {};
      reserva = {
        ...reserva,
        turno_nombre: t.nombre,
        hora_inicio: t.hora_inicio,
        hora_fin: t.hora_fin
      };
    }

    return res.json({ success: true, data: reserva });
  } catch (error) {
    console.error('Error al consultar reserva:', error);
    return res.status(500).json({ success: false, message: 'Error al consultar reserva.' });
  }
};

// Listar todas las reservas - Rol: Administrador
exports.getReservas = async (req, res) => {
  try {
    const { estado } = req.query;
    let reservas = [];

    if (db.isPostgresConnected()) {
      let sql = `
        SELECT r.*, u.nombre AS cliente_nombre, u.email AS cliente_email, u.telefono AS cliente_telefono,
               t.nombre AS turno_nombre
        FROM reservas r
        LEFT JOIN usuarios u ON r.usuario_id = u.id
        JOIN turnos t ON r.turno_id = t.id
      `;
      const params = [];
      if (estado) {
        sql += ` WHERE r.estado = $1`;
        params.push(estado);
      }
      sql += ` ORDER BY r.fecha_evento DESC`;

      const result = await db.query(sql, params);
      reservas = result.rows;
    } else {
      reservas = db.memoryDb.reservas.map(r => {
        const t = db.memoryDb.turnos.find(tu => tu.id === r.turno_id) || {};
        return {
          ...r,
          turno_nombre: t.nombre
        };
      });
      if (estado) {
        reservas = reservas.filter(r => r.estado === estado);
      }
    }

    return res.json({ success: true, data: reservas });
  } catch (error) {
    console.error('Error al listar reservas:', error);
    return res.status(500).json({ success: false, message: 'Error al obtener listado de reservas.' });
  }
};

// Cambiar estado de la reserva (Ocupado, Reservado, Finalizada, Rechazada/Cancelada) - Rol: Administrador
exports.actualizarEstado = async (req, res) => {
  try {
    const { id } = req.params;
    const { estado, motivo_rechazo, fecha_limite_sena } = req.body;

    const validStates = ['PENDIENTE', 'PENDIENTE_SENA', 'RESERVADO', 'OCUPADO', 'CONFIRMADA', 'CANCELADA', 'RECHAZADA', 'FINALIZADA'];
    if (!validStates.includes(estado)) {
      return res.status(400).json({ success: false, message: 'Estado inválido.' });
    }

    if ((estado === 'RECHAZADA' || estado === 'CANCELADA') && (!motivo_rechazo || !String(motivo_rechazo).trim())) {
      return res.status(400).json({
        success: false,
        message: 'Debés indicar el motivo del rechazo o cancelación (ej. falta de pago de seña antes de la fecha límite).'
      });
    }

    let reservaActualizada;
    const motivoFinal = (estado === 'RECHAZADA' || estado === 'CANCELADA') ? String(motivo_rechazo).trim() : null;
    const fechaRechazo = (estado === 'RECHAZADA' || estado === 'CANCELADA') ? new Date() : null;

    if (db.isPostgresConnected()) {
      await db.query(`ALTER TABLE reservas ADD COLUMN IF NOT EXISTS motivo_rechazo TEXT, ADD COLUMN IF NOT EXISTS fecha_limite_sena DATE, ADD COLUMN IF NOT EXISTS fecha_rechazo TIMESTAMPTZ;`).catch(() => {});
      const result = await db.query(`
        UPDATE reservas
        SET estado = $1,
            motivo_rechazo = COALESCE($2, motivo_rechazo),
            fecha_rechazo = COALESCE($3, fecha_rechazo),
            fecha_limite_sena = COALESCE($4, fecha_limite_sena)
        WHERE id = $5
        RETURNING *;
      `, [estado, motivoFinal, fechaRechazo, fecha_limite_sena || null, id]);
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Reserva no encontrada.' });
      }
      reservaActualizada = result.rows[0];
    } else {
      const r = db.memoryDb.reservas.find(item => item.id === parseInt(id, 10));
      if (!r) {
        return res.status(404).json({ success: false, message: 'Reserva no encontrada.' });
      }
      r.estado = estado;
      if (motivoFinal) {
        r.motivo_rechazo = motivoFinal;
        r.fecha_rechazo = fechaRechazo;
      }
      if (fecha_limite_sena) {
        r.fecha_limite_sena = fecha_limite_sena;
      }
      reservaActualizada = r;
      db.saveMemoryDb();
    }

    return res.json({
      success: true,
      message: `Estado de la reserva actualizado a "${estado}".`,
      data: reservaActualizada
    });
  } catch (error) {
    console.error('Error al actualizar estado:', error);
    return res.status(500).json({ success: false, message: 'Error al actualizar estado de reserva.' });
  }
};

// Registrar pago o seña a una reserva (e imputarlo automáticamente en Caja) - Rol: Administrador
exports.registrarPago = async (req, res) => {
  try {
    const { id } = req.params;
    const { monto, metodo_pago, comprobante_ref, notas } = req.body;

    if (!monto || !metodo_pago) {
      return res.status(400).json({ success: false, message: 'Monto y método de pago son obligatorios.' });
    }

    const montoNum = parseFloat(monto);
    if (isNaN(montoNum) || montoNum <= 0) {
      return res.status(400).json({ success: false, message: 'El monto debe ser mayor a 0.' });
    }

    let nuevoPago;
    let reservaActualizada;
    const hoy = new Date().toISOString().split('T')[0];

    if (db.isPostgresConnected()) {
      // Insertar pago
      const pRes = await db.query(`
        INSERT INTO pagos (reserva_id, monto, metodo_pago, comprobante_ref, notas)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *;
      `, [id, montoNum, metodo_pago, comprobante_ref, notas]);
      nuevoPago = pRes.rows[0];

      // Actualizar monto_sena en reserva y pasar a RESERVADO si estaba pendiente
      const rRes = await db.query(`
        UPDATE reservas 
        SET monto_sena = COALESCE(monto_sena, 0) + $1,
            estado = CASE WHEN estado IN ('PENDIENTE', 'PENDIENTE_SENA') THEN 'RESERVADO' ELSE estado END
        WHERE id = $2
        RETURNING *;
      `, [montoNum, id]);
      reservaActualizada = rRes.rows[0];

      // Registrar ingreso automáticamente en movimientos_caja
      await db.query(`
        CREATE TABLE IF NOT EXISTS movimientos_caja (
          id SERIAL PRIMARY KEY,
          tipo VARCHAR(20) NOT NULL,
          categoria VARCHAR(50) NOT NULL,
          descripcion TEXT NOT NULL,
          monto DECIMAL(12,2) NOT NULL,
          metodo_pago VARCHAR(40) NOT NULL DEFAULT 'EFECTIVO',
          reserva_id INT REFERENCES reservas(id) ON DELETE SET NULL,
          fecha_movimiento DATE NOT NULL DEFAULT CURRENT_DATE,
          usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
        );
      `).catch(() => {});

      const catCaja = Number(reservaActualizada.monto_sena || 0) >= Number(reservaActualizada.total_general || 0) ? 'SALDO_EVENTO' : 'SENA_RESERVA';
      await db.query(`
        INSERT INTO movimientos_caja (tipo, categoria, descripcion, monto, metodo_pago, reserva_id, fecha_movimiento, usuario_id)
        VALUES ('INGRESO', $1, $2, $3, $4, $5, $6, $7);
      `, [
        catCaja,
        `Cobro de reserva ${reservaActualizada.codigo_reserva} (${comprobante_ref || metodo_pago})`,
        montoNum,
        metodo_pago,
        reservaActualizada.id,
        hoy,
        req.user ? req.user.id : null
      ]);
    } else {
      const r = db.memoryDb.reservas.find(item => item.id === parseInt(id, 10));
      if (!r) {
        return res.status(404).json({ success: false, message: 'Reserva no encontrada.' });
      }

      nuevoPago = {
        id: db.memoryDb.pagos.length + 1,
        reserva_id: parseInt(id, 10),
        monto: montoNum,
        metodo_pago,
        comprobante_ref: comprobante_ref || '',
        fecha_pago: hoy,
        estado: 'APROBADO',
        notas: notas || ''
      };
      db.memoryDb.pagos.push(nuevoPago);

      r.monto_sena = (r.monto_sena || 0) + montoNum;
      if (['PENDIENTE', 'PENDIENTE_SENA'].includes(r.estado)) {
        r.estado = 'RESERVADO';
      }
      reservaActualizada = r;

      if (!db.memoryDb.movimientos_caja) db.memoryDb.movimientos_caja = [];
      const nextCajaId = db.memoryDb.movimientos_caja.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1;
      const catCaja = Number(r.monto_sena || 0) >= Number(r.total_general || 0) ? 'SALDO_EVENTO' : 'SENA_RESERVA';
      db.memoryDb.movimientos_caja.push({
        id: nextCajaId,
        tipo: 'INGRESO',
        categoria: catCaja,
        descripcion: `Cobro reserva ${r.codigo_reserva} - ${r.cliente_nombre} (${metodo_pago})`,
        monto: montoNum,
        metodo_pago,
        reserva_id: r.id,
        fecha_movimiento: hoy,
        usuario_id: req.user ? req.user.id : 1,
        created_at: new Date()
      });
      db.saveMemoryDb();
    }

    return res.json({
      success: true,
      message: 'Pago registrado con éxito en la reserva y en Caja.',
      pago: nuevoPago,
      reserva: reservaActualizada
    });
  } catch (error) {
    console.error('Error al registrar pago:', error);
    return res.status(500).json({ success: false, message: 'Error al registrar pago.' });
  }
};

async function construirReporteReservas(queryParams) {
  const { categoria, desde, hasta } = queryParams;
  let todas = [];

  if (db.isPostgresConnected()) {
    const sql = `
      SELECT r.*, u.nombre AS cliente_nombre, u.email AS cliente_email, u.telefono AS cliente_telefono,
             t.nombre AS turno_nombre
      FROM reservas r
      LEFT JOIN usuarios u ON r.usuario_id = u.id
      JOIN turnos t ON r.turno_id = t.id
      ORDER BY r.fecha_evento DESC, r.id DESC;
    `;
    const result = await db.query(sql);
    todas = result.rows;
  } else {
    todas = db.memoryDb.reservas.map(r => {
      const t = db.memoryDb.turnos.find(tu => tu.id === r.turno_id) || {};
      return { ...r, turno_nombre: t.nombre };
    }).sort((a, b) => String(b.fecha_evento).localeCompare(String(a.fecha_evento)));
  }

  const resumen = {
    total: todas.length,
    en_curso: todas.filter(r => ['OCUPADO', 'RESERVADO', 'CONFIRMADA', 'PENDIENTE', 'PENDIENTE_SENA'].includes(r.estado)).length,
    pendientes: todas.filter(r => ['PENDIENTE', 'PENDIENTE_SENA'].includes(r.estado)).length,
    realizados: todas.filter(r => r.estado === 'FINALIZADA').length,
    rechazados: todas.filter(r => ['RECHAZADA', 'CANCELADA'].includes(r.estado)).length,
    total_senas: todas.reduce((acc, r) => acc + (parseFloat(r.monto_sena) || 0), 0),
    total_facturado: todas
      .filter(r => !['RECHAZADA', 'CANCELADA'].includes(r.estado))
      .reduce((acc, r) => acc + (parseFloat(r.total_general) || 0), 0)
  };

  let filtradas = [...todas];
  if (categoria === 'EN_CURSO') {
    filtradas = filtradas.filter(r => ['OCUPADO', 'RESERVADO', 'CONFIRMADA', 'PENDIENTE', 'PENDIENTE_SENA'].includes(r.estado));
  } else if (categoria === 'PENDIENTES') {
    filtradas = filtradas.filter(r => ['PENDIENTE', 'PENDIENTE_SENA'].includes(r.estado));
  } else if (categoria === 'REALIZADOS') {
    filtradas = filtradas.filter(r => r.estado === 'FINALIZADA');
  } else if (categoria === 'RECHAZADOS') {
    filtradas = filtradas.filter(r => ['RECHAZADA', 'CANCELADA'].includes(r.estado));
  }

  if (desde) {
    filtradas = filtradas.filter(r => String(r.fecha_evento).slice(0, 10) >= desde);
  }
  if (hasta) {
    filtradas = filtradas.filter(r => String(r.fecha_evento).slice(0, 10) <= hasta);
  }

  return {
    resumen,
    reservas: filtradas,
    filtros: { categoria: categoria || 'TODOS', desde, hasta }
  };
}

// Reportes y seguimiento de eventos (Admin)
exports.getReportesReservas = async (req, res) => {
  try {
    const data = await construirReporteReservas(req.query);
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Error al generar reporte de eventos:', error);
    return res.status(500).json({ success: false, message: 'Error al generar el reporte de eventos.' });
  }
};

// Descargar Reporte de Eventos en PDF (Admin)
exports.descargarPdfReportes = async (req, res) => {
  try {
    const data = await construirReporteReservas(req.query);
    generarPdfReporteReservas(data, res);
  } catch (error) {
    console.error('Error al generar PDF de reporte:', error);
    return res.status(500).json({ success: false, message: 'Error al generar PDF de reporte.' });
  }
};

// Descargar comprobante oficial de reserva en PDF
exports.descargarPdfReserva = async (req, res) => {
  try {
    const { id } = req.params;
    let reserva;

    if (db.isPostgresConnected()) {
      const sql = `
        SELECT r.*, u.nombre AS cliente_nombre, u.email AS cliente_email, u.telefono AS cliente_telefono,
               t.nombre AS turno_nombre
        FROM reservas r
        LEFT JOIN usuarios u ON r.usuario_id = u.id
        JOIN turnos t ON r.turno_id = t.id
        WHERE r.id = $1;
      `;
      const result = await db.query(sql, [id]);
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Reserva no encontrada.' });
      }
      reserva = result.rows[0];
    } else {
      reserva = db.memoryDb.reservas.find(r => r.id === parseInt(id, 10));
      if (!reserva) {
        return res.status(404).json({ success: false, message: 'Reserva no encontrada.' });
      }
      const t = db.memoryDb.turnos.find(tu => tu.id === reserva.turno_id) || {};
      reserva = { ...reserva, turno_nombre: t.nombre };
    }

    generarPdfReserva(reserva, res);
  } catch (error) {
    console.error('Error al generar PDF de reserva:', error);
    return res.status(500).json({ success: false, message: 'Error al generar comprobante PDF.' });
  }
};
