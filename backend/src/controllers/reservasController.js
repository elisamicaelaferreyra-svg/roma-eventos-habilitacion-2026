const db = require('../config/db');
const { generarPdfReserva, generarPdfReporteReservas, generarPdfEstadisticasAnuales } = require('../services/pdfService');

const MESES_NOMBRE = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const MESES_CORTO = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const ESTADOS_COMERCIALES = ['PENDIENTE', 'PENDIENTE_SENA', 'RESERVADO', 'OCUPADO', 'CONFIRMADA', 'FINALIZADA'];
const ESTADOS_CONFIRMADOS = ['RESERVADO', 'OCUPADO', 'CONFIRMADA', 'FINALIZADA'];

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

// Construye estadísticas y KPIs anuales agrupados (excluyendo bloqueos administrativos y reservas rechazadas/canceladas)
async function construirEstadisticasAnuales(anioParam) {
  const anioActual = new Date().getFullYear();
  const parsedAnio = parseInt(anioParam, 10);
  const anio = Number.isFinite(parsedAnio) && parsedAnio >= 2020 && parsedAnio <= 2100 ? parsedAnio : anioActual;
  const anioAnterior = anio - 1;

  const mensual = MESES_NOMBRE.map((nombre, i) => ({
    mes: i + 1,
    nombre,
    corto: MESES_CORTO[i],
    cantidad_reservas: 0,
    cantidad_anio_anterior: 0,
    ingresos_base: 0,
    ingresos_adicionales: 0,
    facturacion_total: 0,
    ingresos_cobrados: 0,
    ingresos_proyectados: 0,
    ticket_promedio: 0
  }));

  let aniosSet = new Set([anioActual - 1, anioActual, anioActual + 1, anio]);
  let porTurno = [];
  let desgloseAdicionales = [];
  let reservasConfirmadas = 0;
  let reservasPendientes = 0;
  let hasPrevYearData = false;

  if (db.isPostgresConnected()) {
    const yearsRes = await db.query(`
      SELECT DISTINCT EXTRACT(YEAR FROM fecha_evento)::int AS anio
      FROM reservas
      WHERE fecha_evento IS NOT NULL
      ORDER BY anio ASC;
    `);
    yearsRes.rows.forEach(r => {
      if (r.anio) aniosSet.add(r.anio);
    });

    const mensualSql = `
      SELECT EXTRACT(MONTH FROM fecha_evento)::int AS mes,
             COUNT(*)::int AS cantidad_reservas,
             COALESCE(SUM(total_quincho), 0)::float8 AS ingresos_base,
             COALESCE(SUM(total_adicionales), 0)::float8 AS ingresos_adicionales,
             COALESCE(SUM(total_general), 0)::float8 AS facturacion_total,
             COALESCE(SUM(LEAST(total_general, GREATEST(0, COALESCE(monto_sena, 0)))), 0)::float8 AS ingresos_cobrados
      FROM reservas
      WHERE EXTRACT(YEAR FROM fecha_evento)::int = $1
        AND UPPER(TRIM(estado)) IN ('PENDIENTE', 'PENDIENTE_SENA', 'RESERVADO', 'OCUPADO', 'CONFIRMADA', 'FINALIZADA')
      GROUP BY mes
      ORDER BY mes ASC;
    `;
    const [mRes, prevRes] = await Promise.all([
      db.query(mensualSql, [anio]),
      db.query(`
        SELECT EXTRACT(MONTH FROM fecha_evento)::int AS mes,
               COUNT(*)::int AS cantidad_reservas
        FROM reservas
        WHERE EXTRACT(YEAR FROM fecha_evento)::int = $1
          AND UPPER(TRIM(estado)) IN ('PENDIENTE', 'PENDIENTE_SENA', 'RESERVADO', 'OCUPADO', 'CONFIRMADA', 'FINALIZADA')
        GROUP BY mes;
      `, [anioAnterior])
    ]);

    mRes.rows.forEach(row => {
      const m = mensual[row.mes - 1];
      if (!m) return;
      m.cantidad_reservas = Number(row.cantidad_reservas || 0);
      m.ingresos_base = Math.round(Number(row.ingresos_base || 0));
      m.ingresos_adicionales = Math.round(Number(row.ingresos_adicionales || 0));
      m.facturacion_total = Math.round(Number(row.facturacion_total || 0));
      m.ingresos_cobrados = Math.round(Number(row.ingresos_cobrados || 0));
      m.ingresos_proyectados = Math.max(0, m.facturacion_total - m.ingresos_cobrados);
      m.ticket_promedio = m.cantidad_reservas > 0 ? Math.round(m.facturacion_total / m.cantidad_reservas) : 0;
    });

    prevRes.rows.forEach(row => {
      const m = mensual[row.mes - 1];
      if (!m) return;
      const cant = Number(row.cantidad_reservas || 0);
      m.cantidad_anio_anterior = cant;
      if (cant > 0) hasPrevYearData = true;
    });

    const estRes = await db.query(`
      SELECT UPPER(TRIM(estado)) AS estado, COUNT(*)::int AS cant
      FROM reservas
      WHERE EXTRACT(YEAR FROM fecha_evento)::int = $1
        AND UPPER(TRIM(estado)) IN ('PENDIENTE', 'PENDIENTE_SENA', 'RESERVADO', 'OCUPADO', 'CONFIRMADA', 'FINALIZADA')
      GROUP BY UPPER(TRIM(estado));
    `, [anio]);
    estRes.rows.forEach(r => {
      if (ESTADOS_CONFIRMADOS.includes(r.estado)) reservasConfirmadas += r.cant;
      else reservasPendientes += r.cant;
    });

    const turnoRes = await db.query(`
      SELECT t.id AS turno_id, t.nombre,
             COUNT(r.id)::int AS cantidad,
             COALESCE(SUM(r.total_general), 0)::float8 AS facturacion
      FROM turnos t
      LEFT JOIN reservas r
        ON r.turno_id = t.id
        AND EXTRACT(YEAR FROM r.fecha_evento)::int = $1
        AND UPPER(TRIM(r.estado)) IN ('PENDIENTE', 'PENDIENTE_SENA', 'RESERVADO', 'OCUPADO', 'CONFIRMADA', 'FINALIZADA')
      GROUP BY t.id, t.nombre
      ORDER BY t.id ASC;
    `, [anio]);
    porTurno = turnoRes.rows.map(t => ({
      turno_id: t.turno_id,
      nombre: t.nombre,
      cantidad: Number(t.cantidad || 0),
      facturacion: Math.round(Number(t.facturacion || 0))
    }));

    const adicRes = await db.query(`
      SELECT p.nombre,
             COALESCE(SUM(d.cantidad), 0)::int AS cantidad,
             COALESCE(SUM(d.subtotal), 0)::float8 AS ingresos
      FROM detalle_reserva_adicionales d
      JOIN reservas r ON d.reserva_id = r.id
      JOIN productos_adicionales p ON d.producto_id = p.id
      WHERE EXTRACT(YEAR FROM r.fecha_evento)::int = $1
        AND UPPER(TRIM(r.estado)) IN ('PENDIENTE', 'PENDIENTE_SENA', 'RESERVADO', 'OCUPADO', 'CONFIRMADA', 'FINALIZADA')
      GROUP BY p.id, p.nombre
      ORDER BY ingresos DESC;
    `, [anio]);
    desgloseAdicionales = adicRes.rows.map(a => ({
      nombre: a.nombre,
      cantidad: Number(a.cantidad || 0),
      ingresos: Math.round(Number(a.ingresos || 0))
    }));
  } else {
    const todas = (db.memoryDb.reservas || []).filter(r =>
      ESTADOS_COMERCIALES.includes(String(r.estado || '').trim().toUpperCase())
    );
    todas.forEach(r => {
      const y = parseInt(String(r.fecha_evento || '').slice(0, 4), 10);
      if (Number.isFinite(y)) aniosSet.add(y);
    });

    const delAnio = todas.filter(r => parseInt(String(r.fecha_evento || '').slice(0, 4), 10) === anio);
    const delAnterior = todas.filter(r => parseInt(String(r.fecha_evento || '').slice(0, 4), 10) === anioAnterior);

    delAnio.forEach(r => {
      const mesIdx = parseInt(String(r.fecha_evento || '').slice(5, 7), 10) - 1;
      const m = mensual[mesIdx];
      if (!m) return;
      const totalGen = Number(r.total_general || 0);
      const totalBase = Number(r.total_quincho || 0);
      const totalAdic = Number(r.total_adicionales || 0);
      const cobrado = Math.min(totalGen, Math.max(0, Number(r.monto_sena || 0)));

      m.cantidad_reservas += 1;
      m.ingresos_base += Math.round(totalBase);
      m.ingresos_adicionales += Math.round(totalAdic);
      m.facturacion_total += Math.round(totalGen);
      m.ingresos_cobrados += Math.round(cobrado);
      m.ingresos_proyectados = Math.max(0, m.facturacion_total - m.ingresos_cobrados);
      m.ticket_promedio = Math.round(m.facturacion_total / m.cantidad_reservas);

      const est = String(r.estado || '').trim().toUpperCase();
      if (ESTADOS_CONFIRMADOS.includes(est)) reservasConfirmadas += 1;
      else reservasPendientes += 1;
    });

    delAnterior.forEach(r => {
      const mesIdx = parseInt(String(r.fecha_evento || '').slice(5, 7), 10) - 1;
      const m = mensual[mesIdx];
      if (!m) return;
      m.cantidad_anio_anterior += 1;
      hasPrevYearData = true;
    });

    porTurno = (db.memoryDb.turnos || []).map(t => {
      const resTurno = delAnio.filter(r => Number(r.turno_id) === Number(t.id));
      return {
        turno_id: t.id,
        nombre: t.nombre,
        cantidad: resTurno.length,
        facturacion: Math.round(resTurno.reduce((acc, r) => acc + Number(r.total_general || 0), 0))
      };
    });

    const adicMap = new Map();
    delAnio.forEach(r => {
      (r.adicionales || []).forEach(ad => {
        const prodRef = (db.memoryDb.productos_adicionales || []).find(p => Number(p.id) === Number(ad.producto_id));
        const nombreProd = ad.nombre || prodRef?.nombre || 'Adicional';
        const prev = adicMap.get(nombreProd) || { nombre: nombreProd, cantidad: 0, ingresos: 0 };
        prev.cantidad += Number(ad.cantidad || 0);
        prev.ingresos += Math.round(Number(ad.subtotal || 0));
        adicMap.set(nombreProd, prev);
      });
    });
    desgloseAdicionales = Array.from(adicMap.values()).sort((a, b) => b.ingresos - a.ingresos);
  }

  // Totales y KPIs derivados
  const facturacionTotal = mensual.reduce((acc, m) => acc + m.facturacion_total, 0);
  const ingresosCobrados = mensual.reduce((acc, m) => acc + m.ingresos_cobrados, 0);
  const ingresosProyectados = mensual.reduce((acc, m) => acc + m.ingresos_proyectados, 0);
  const ingresosBase = mensual.reduce((acc, m) => acc + m.ingresos_base, 0);
  const ingresosAdicionales = mensual.reduce((acc, m) => acc + m.ingresos_adicionales, 0);
  const cantidadReservas = mensual.reduce((acc, m) => acc + m.cantidad_reservas, 0);
  const ticketPromedio = cantidadReservas > 0 ? Math.round(facturacionTotal / cantidadReservas) : 0;

  let mesRecord = null;
  mensual.forEach(m => {
    if (m.facturacion_total > 0 && (!mesRecord || m.facturacion_total > mesRecord.facturacion)) {
      mesRecord = {
        mes: m.mes,
        nombre: m.nombre,
        corto: m.corto,
        facturacion: m.facturacion_total,
        cantidad: m.cantidad_reservas
      };
    }
  });

  const porTurnoFinal = porTurno.map(t => ({
    ...t,
    porcentaje: cantidadReservas > 0 ? Number(((t.cantidad * 100) / cantidadReservas).toFixed(1)) : 0
  }));

  let ingresosSillas = 0;
  let ingresosTablones = 0;
  let ingresosOtros = 0;
  desgloseAdicionales.forEach(item => {
    const low = String(item.nombre || '').toLowerCase();
    if (low.includes('silla')) ingresosSillas += item.ingresos;
    else if (low.includes('tabl')) ingresosTablones += item.ingresos;
    else ingresosOtros += item.ingresos;
  });

  // Si en reservas legacy total_adicionales > suma de detalle, asignar al remanente
  const sumaDetalleAdic = ingresosSillas + ingresosTablones + ingresosOtros;
  if (ingresosAdicionales > sumaDetalleAdic) {
    ingresosOtros += (ingresosAdicionales - sumaDetalleAdic);
  }

  return {
    anio,
    anio_anterior: anioAnterior,
    tiene_comparacion_anterior: hasPrevYearData,
    anios_disponibles: Array.from(aniosSet).sort((a, b) => a - b),
    kpis: {
      facturacion_total: facturacionTotal,
      ingresos_cobrados: ingresosCobrados,
      ingresos_proyectados: ingresosProyectados,
      ingresos_base: ingresosBase,
      ingresos_adicionales: ingresosAdicionales,
      cantidad_reservas: cantidadReservas,
      reservas_confirmadas: reservasConfirmadas,
      reservas_pendientes: reservasPendientes,
      ticket_promedio: ticketPromedio,
      mes_record: mesRecord
    },
    mensual,
    por_turno: porTurnoFinal,
    impacto_adicionales: {
      ingresos_base: ingresosBase,
      ingresos_sillas: ingresosSillas,
      ingresos_tablones: ingresosTablones,
      ingresos_otros_adicionales: ingresosOtros,
      total_adicionales: ingresosAdicionales,
      porcentaje_adicionales: facturacionTotal > 0 ? Number(((ingresosAdicionales * 100) / facturacionTotal).toFixed(1)) : 0,
      desglose_items: desgloseAdicionales
    }
  };
}

// Estadísticas anuales agregadas para gráficos KPI (Admin)
exports.getEstadisticasAnuales = async (req, res) => {
  try {
    const data = await construirEstadisticasAnuales(req.query.anio);
    return res.json({ success: true, data });
  } catch (error) {
    console.error('Error al generar estadísticas anuales:', error);
    return res.status(500).json({ success: false, message: 'Error al calcular estadísticas anuales.' });
  }
};

// Exportar Resumen Anual en PDF (Admin)
exports.descargarPdfEstadisticas = async (req, res) => {
  try {
    const data = await construirEstadisticasAnuales(req.query.anio);
    generarPdfEstadisticasAnuales(data, res);
  } catch (error) {
    console.error('Error al generar PDF de estadísticas:', error);
    return res.status(500).json({ success: false, message: 'Error al generar PDF del resumen anual.' });
  }
};

// Exportar Resumen Anual en CSV (Admin)
exports.descargarCsvEstadisticas = async (req, res) => {
  try {
    const { anio, kpis, mensual } = await construirEstadisticasAnuales(req.query.anio);
    const lineas = [
      'Mes,Cant. Reservas,Ingresos Base ($),Ingresos Adicionales ($),Total Facturado ($),Cobrado ($),Proyectado ($),Ticket Promedio ($)'
    ];
    mensual.forEach(m => {
      lineas.push([
        m.nombre,
        m.cantidad_reservas,
        m.ingresos_base,
        m.ingresos_adicionales,
        m.facturacion_total,
        m.ingresos_cobrados,
        m.ingresos_proyectados,
        m.ticket_promedio
      ].join(','));
    });
    lineas.push([
      `TOTAL ${anio}`,
      kpis.cantidad_reservas,
      kpis.ingresos_base,
      kpis.ingresos_adicionales,
      kpis.facturacion_total,
      kpis.ingresos_cobrados,
      kpis.ingresos_proyectados,
      kpis.ticket_promedio
    ].join(','));

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=Resumen_Anual_RomaEventos_${anio}.csv`);
    return res.send('\uFEFF' + lineas.join('\n'));
  } catch (error) {
    console.error('Error al generar CSV de estadísticas:', error);
    return res.status(500).json({ success: false, message: 'Error al exportar CSV del resumen anual.' });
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
