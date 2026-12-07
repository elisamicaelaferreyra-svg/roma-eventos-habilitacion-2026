const db = require('../config/db');
const { generarPdfPresupuesto } = require('../services/pdfService');

// Calcular presupuesto en tiempo real
exports.calcularPresupuesto = async (req, res) => {
  try {
    const { turno_id, adicionales } = req.body;

    if (!turno_id) {
      return res.status(400).json({ success: false, message: 'Debe seleccionar un turno para calcular el presupuesto.' });
    }

    let turno;
    let productosDb;

    if (db.isPostgresConnected()) {
      const turnoRes = await db.query('SELECT * FROM turnos WHERE id = $1 AND activo = TRUE', [turno_id]);
      turno = turnoRes.rows[0];

      const prodRes = await db.query('SELECT * FROM productos_adicionales WHERE activo = TRUE');
      productosDb = prodRes.rows;
    } else {
      turno = db.memoryDb.turnos.find(t => t.id === parseInt(turno_id, 10) && t.activo);
      productosDb = db.memoryDb.productos_adicionales.filter(p => p.activo);
    }

    if (!turno) {
      return res.status(404).json({ success: false, message: 'El turno seleccionado no existe o no está habilitado.' });
    }

    const total_quincho = parseFloat(turno.precio_base);
    let total_adicionales = 0;
    const desglose_adicionales = [];

    if (adicionales && Array.isArray(adicionales)) {
      for (const item of adicionales) {
        const prod = productosDb.find(p => p.id === parseInt(item.producto_id, 10));
        const cantidad = parseInt(item.cantidad, 10) || 0;

        if (prod && cantidad > 0) {
          // Validar stock disponible
          if (cantidad > prod.stock_total) {
            return res.status(400).json({
              success: false,
              message: `La cantidad solicitada para "${prod.nombre}" (${cantidad}) supera el stock disponible (${prod.stock_total}).`
            });
          }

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
    const monto_sena_sugerido = Math.round(total_general * 0.30); // 30% de seña preventiva

    return res.json({
      success: true,
      data: {
        turno_id: turno.id,
        turno_nombre: turno.nombre,
        horario: `${turno.hora_inicio.slice(0, 5)} a ${turno.hora_fin.slice(0, 5)} hs`,
        total_quincho,
        total_adicionales,
        total_general,
        monto_sena_sugerido,
        adicionales: desglose_adicionales,
        servicios_incluidos: [
          'Pileta de natación de uso recreativo',
          'Baños sanitarios independientes para mujeres y varones',
          'Sector de asador y parrilla techada completa con mesada',
          'Cancha de fútbol y terreno amplio parquizado'
        ]
      }
    });
  } catch (error) {
    console.error('Error al calcular presupuesto:', error);
    return res.status(500).json({ success: false, message: 'Error al calcular el presupuesto.' });
  }
};

// Generar y descargar el Presupuesto en PDF
exports.descargarPdfPresupuesto = async (req, res) => {
  try {
    const { cliente_nombre, cliente_email, cliente_telefono, fecha_evento, turno_id, adicionales } = req.body;

    if (!turno_id) {
      return res.status(400).json({ success: false, message: 'Debe especificar el turno para emitir el presupuesto.' });
    }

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

    const total_quincho = parseFloat(turno.precio_base);
    let total_adicionales = 0;
    const desglose_adicionales = [];

    if (adicionales && Array.isArray(adicionales)) {
      adicionales.forEach(item => {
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
      });
    }

    const total_general = total_quincho + total_adicionales;
    const codigo_presupuesto = `COT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const fechaValidez = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const presupuestoObj = {
      codigo_presupuesto,
      cliente_nombre: cliente_nombre || 'Cliente Particular',
      cliente_email: cliente_email || '',
      cliente_telefono: cliente_telefono || '',
      fecha_evento: fecha_evento || 'Fecha a convenir',
      turno_nombre: turno.nombre,
      horario: `${turno.hora_inicio.slice(0, 5)} a ${turno.hora_fin.slice(0, 5)} hs`,
      total_quincho,
      total_adicionales,
      total_general,
      valido_hasta: fechaValidez,
      adicionales: desglose_adicionales
    };

    // Guardar en base de datos si está conectada
    if (db.isPostgresConnected()) {
      try {
        const insertRes = await db.query(`
          INSERT INTO presupuestos 
          (codigo_presupuesto, cliente_nombre, cliente_email, cliente_telefono, fecha_evento, turno_id, total_quincho, total_adicionales, total_general, valido_hasta)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          RETURNING id;
        `, [
          codigo_presupuesto,
          presupuestoObj.cliente_nombre,
          presupuestoObj.cliente_email,
          presupuestoObj.cliente_telefono,
          fecha_evento || new Date().toISOString().split('T')[0],
          turno.id,
          total_quincho,
          total_adicionales,
          total_general,
          fechaValidez
        ]);

        const presupuestoId = insertRes.rows[0].id;
        for (const item of desglose_adicionales) {
          await db.query(`
            INSERT INTO detalle_presupuesto_adicionales (presupuesto_id, producto_id, cantidad, precio_unitario_historico, subtotal)
            VALUES ($1, $2, $3, $4, $5)
          `, [presupuestoId, item.producto_id, item.cantidad, item.precio_unitario, item.subtotal]);
        }
      } catch (saveErr) {
        console.warn('Advertencia al guardar registro de presupuesto:', saveErr.message);
      }
    }

    // Renderizar PDF y enviar respuesta en streaming
    generarPdfPresupuesto(presupuestoObj, res);
  } catch (error) {
    console.error('Error al generar PDF de presupuesto:', error);
    return res.status(500).json({ success: false, message: 'Error al generar el documento PDF.' });
  }
};
