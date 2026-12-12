const db = require('../config/db');
const { generarPdfCaja } = require('../services/pdfService');

async function ensureCajaTable() {
  if (!db.isPostgresConnected()) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS movimientos_caja (
      id SERIAL PRIMARY KEY,
      tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('INGRESO', 'EGRESO')),
      categoria VARCHAR(50) NOT NULL,
      descripcion TEXT NOT NULL,
      monto DECIMAL(12,2) NOT NULL CHECK (monto > 0),
      metodo_pago VARCHAR(40) NOT NULL DEFAULT 'EFECTIVO',
      reserva_id INT REFERENCES reservas(id) ON DELETE SET NULL,
      fecha_movimiento DATE NOT NULL DEFAULT CURRENT_DATE,
      usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

function calcularResumen(movimientos) {
  let total_ingresos = 0;
  let total_egresos = 0;
  let total_roturas = 0;
  let total_reposicion = 0;

  for (const m of movimientos) {
    const monto = parseFloat(m.monto) || 0;
    if (m.tipo === 'INGRESO') {
      total_ingresos += monto;
    } else {
      total_egresos += monto;
      if (m.categoria === 'GASTO_ROTURA') total_roturas += monto;
      if (m.categoria === 'COMPRA_REPOSICION') total_reposicion += monto;
    }
  }

  return {
    total_ingresos,
    total_egresos,
    saldo_neto: total_ingresos - total_egresos,
    total_roturas,
    total_reposicion,
    cantidad_movimientos: movimientos.length
  };
}

async function obtenerMovimientosFiltrados(queryParams) {
  const { tipo, categoria, metodo_pago, desde, hasta } = queryParams;
  let movimientos = [];

  if (db.isPostgresConnected()) {
    await ensureCajaTable();
    let sql = `
      SELECT m.*, r.codigo_reserva
      FROM movimientos_caja m
      LEFT JOIN reservas r ON m.reserva_id = r.id
      WHERE 1=1
    `;
    const params = [];
    let idx = 1;

    if (tipo) {
      sql += ` AND m.tipo = $${idx++}`;
      params.push(tipo);
    }
    if (categoria) {
      sql += ` AND m.categoria = $${idx++}`;
      params.push(categoria);
    }
    if (metodo_pago) {
      sql += ` AND m.metodo_pago = $${idx++}`;
      params.push(metodo_pago);
    }
    if (desde) {
      sql += ` AND m.fecha_movimiento::date >= $${idx++}::date`;
      params.push(desde);
    }
    if (hasta) {
      sql += ` AND m.fecha_movimiento::date <= $${idx++}::date`;
      params.push(hasta);
    }
    sql += ` ORDER BY m.fecha_movimiento DESC, m.id DESC`;

    const result = await db.query(sql, params);
    movimientos = result.rows;
  } else {
    movimientos = (db.memoryDb.movimientos_caja || []).map(m => {
      const r = m.reserva_id ? db.memoryDb.reservas.find(res => res.id === m.reserva_id) : null;
      return {
        ...m,
        codigo_reserva: r ? r.codigo_reserva : null
      };
    });

    if (tipo) movimientos = movimientos.filter(m => m.tipo === tipo);
    if (categoria) movimientos = movimientos.filter(m => m.categoria === categoria);
    if (metodo_pago) movimientos = movimientos.filter(m => m.metodo_pago === metodo_pago);
    if (desde) movimientos = movimientos.filter(m => String(m.fecha_movimiento).slice(0, 10) >= desde);
    if (hasta) movimientos = movimientos.filter(m => String(m.fecha_movimiento).slice(0, 10) <= hasta);

    movimientos.sort((a, b) => {
      const fa = String(a.fecha_movimiento).slice(0, 10);
      const fb = String(b.fecha_movimiento).slice(0, 10);
      if (fb !== fa) return fb.localeCompare(fa);
      return (b.id || 0) - (a.id || 0);
    });
  }

  return {
    movimientos,
    resumen: calcularResumen(movimientos),
    filtros: { tipo, categoria, metodo_pago, desde, hasta }
  };
}

// Listar movimientos y resumen de caja (Admin)
exports.getCaja = async (req, res) => {
  try {
    const data = await obtenerMovimientosFiltrados(req.query);
    return res.json({
      success: true,
      storage: db.isPostgresConnected() ? 'postgres' : 'json-file',
      data
    });
  } catch (error) {
    console.error('[CAJA] Error al consultar movimientos en BD:', {
      code: error.code || null,
      detail: error.detail || null,
      message: error.message
    });
    return res.status(500).json({
      success: false,
      etapa: 'database',
      message: `Error al consultar movimientos de caja: ${error.message}`
    });
  }
};

// Registrar nuevo ingreso o egreso manual en caja (roturas, reposición, cobros) (Admin)
exports.crearMovimiento = async (req, res) => {
  try {
    const { tipo, categoria, descripcion, monto, metodo_pago, fecha_movimiento, reserva_id } = req.body;

    if (!['INGRESO', 'EGRESO'].includes(tipo)) {
      return res.status(400).json({ success: false, message: 'Tipo inválido (debe ser INGRESO o EGRESO).' });
    }
    if (!categoria || !String(categoria).trim() || !descripcion || !String(descripcion).trim()) {
      return res.status(400).json({ success: false, message: 'Categoría y descripción son obligatorias.' });
    }
    const montoNum = parseFloat(monto);
    if (isNaN(montoNum) || montoNum <= 0) {
      return res.status(400).json({ success: false, message: 'El monto debe ser un número mayor a 0.' });
    }

    const fechaFinal = fecha_movimiento && /^\d{4}-\d{2}-\d{2}$/.test(String(fecha_movimiento).slice(0, 10))
      ? String(fecha_movimiento).slice(0, 10)
      : new Date().toISOString().split('T')[0];
    const categoriaFinal = String(categoria).trim().slice(0, 50);
    const metodoFinal = String(metodo_pago || 'EFECTIVO').trim().slice(0, 40) || 'EFECTIVO';
    const reservaIdNum = reserva_id !== undefined && reserva_id !== null && reserva_id !== ''
      ? parseInt(reserva_id, 10)
      : null;
    if (reserva_id !== undefined && reserva_id !== null && reserva_id !== '' && (!Number.isInteger(reservaIdNum) || reservaIdNum <= 0)) {
      return res.status(400).json({ success: false, message: 'El ID de reserva asociado no es válido.' });
    }

    let nuevo;

    if (db.isPostgresConnected()) {
      await ensureCajaTable();

      let usuarioIdValido = null;
      if (req.user && Number.isInteger(Number(req.user.id))) {
        const userCheck = await db.query('SELECT id FROM usuarios WHERE id = $1 LIMIT 1', [Number(req.user.id)]);
        if (userCheck.rowCount > 0) {
          usuarioIdValido = userCheck.rows[0].id;
        }
      }

      const sql = `
        INSERT INTO movimientos_caja (tipo, categoria, descripcion, monto, metodo_pago, reserva_id, fecha_movimiento, usuario_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7::date, $8)
        RETURNING *;
      `;
      const result = await db.query(sql, [
        tipo,
        categoriaFinal,
        String(descripcion).trim(),
        montoNum,
        metodoFinal,
        reservaIdNum,
        fechaFinal,
        usuarioIdValido
      ]);
      nuevo = result.rows[0];
    } else {
      if (!db.memoryDb.movimientos_caja) db.memoryDb.movimientos_caja = [];
      const nextId = db.memoryDb.movimientos_caja.reduce((max, item) => Math.max(max, item.id || 0), 0) + 1;
      nuevo = {
        id: nextId,
        tipo,
        categoria: categoriaFinal,
        descripcion: String(descripcion).trim(),
        monto: montoNum,
        metodo_pago: metodoFinal,
        reserva_id: reservaIdNum,
        fecha_movimiento: fechaFinal,
        usuario_id: req.user ? req.user.id : 1,
        created_at: new Date()
      };
      db.memoryDb.movimientos_caja.push(nuevo);
      db.saveMemoryDb();
    }

    return res.status(201).json({
      success: true,
      storage: db.isPostgresConnected() ? 'postgres' : 'json-file',
      message: `${tipo === 'INGRESO' ? 'Ingreso' : 'Gasto / Egreso'} registrado en caja correctamente.`,
      data: nuevo
    });
  } catch (error) {
    console.error('[CAJA] Error al registrar movimiento en BD:', {
      code: error.code || null,
      detail: error.detail || null,
      message: error.message
    });
    const esErrorDatos = ['22P02', '23502', '23503', '23514', '22007', '22008'].includes(error.code);
    return res.status(esErrorDatos ? 400 : 500).json({
      success: false,
      etapa: 'database',
      message: `No se pudo guardar el movimiento en la base de datos: ${error.detail || error.message}`
    });
  }
};

// Eliminar movimiento de caja (Admin)
exports.eliminarMovimiento = async (req, res) => {
  try {
    const idNum = parseInt(req.params.id, 10);
    if (!Number.isInteger(idNum) || idNum <= 0) {
      return res.status(400).json({ success: false, message: 'ID de movimiento inválido.' });
    }

    if (db.isPostgresConnected()) {
      await ensureCajaTable();
      const result = await db.query('DELETE FROM movimientos_caja WHERE id = $1 RETURNING id', [idNum]);
      if (result.rowCount === 0) {
        return res.status(404).json({ success: false, message: 'Movimiento no encontrado.' });
      }
    } else {
      const idx = (db.memoryDb.movimientos_caja || []).findIndex(m => m.id === idNum);
      if (idx === -1) {
        return res.status(404).json({ success: false, message: 'Movimiento no encontrado.' });
      }
      db.memoryDb.movimientos_caja.splice(idx, 1);
      db.saveMemoryDb();
    }

    return res.json({ success: true, message: 'Movimiento eliminado de caja.' });
  } catch (error) {
    console.error('[CAJA] Error al eliminar movimiento en BD:', {
      code: error.code || null,
      detail: error.detail || null,
      message: error.message
    });
    return res.status(500).json({
      success: false,
      etapa: 'database',
      message: `Error al eliminar movimiento de caja: ${error.message}`
    });
  }
};

// Exportar resumen y detalle de caja en PDF (Admin)
exports.descargarPdfCaja = async (req, res) => {
  try {
    const data = await obtenerMovimientosFiltrados(req.query);
    generarPdfCaja(data, res);
  } catch (error) {
    console.error('Error al generar PDF de caja:', error);
    return res.status(500).json({ success: false, message: 'Error al generar el PDF de caja.' });
  }
};
