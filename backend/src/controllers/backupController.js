const db = require('../config/db');

const TABLAS_SOPORTADAS = [
  'usuarios',
  'turnos',
  'productos_adicionales',
  'reservas',
  'detalle_reserva_adicionales',
  'pagos',
  'bloqueos_calendario',
  'presupuestos',
  'detalle_presupuesto_adicionales',
  'fotos_carrusel',
  'movimientos_caja'
];

function escapeSqlValue(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (val instanceof Date) return `'${val.toISOString()}'`;
  if (typeof val === 'object') {
    return `'${JSON.stringify(val).replace(/'/g, "''")}'`;
  }
  return `'${String(val).replace(/'/g, "''")}'`;
}

async function obtenerDatosTabla(nombreTabla) {
  if (!TABLAS_SOPORTADAS.includes(nombreTabla)) {
    throw new Error(`Tabla no permitida: ${nombreTabla}`);
  }

  if (db.isPostgresConnected()) {
    try {
      const result = await db.query(`SELECT * FROM ${nombreTabla} ORDER BY id ASC`);
      return result.rows;
    } catch (err) {
      // Si alguna tabla aún no existía en PG, devolver [] sin romper el backup completo
      return [];
    }
  } else {
    if (nombreTabla === 'detalle_reserva_adicionales') {
      const detalles = [];
      for (const r of (db.memoryDb.reservas || [])) {
        for (const ad of (r.adicionales || [])) {
          detalles.push({
            reserva_id: r.id,
            producto_id: ad.producto_id,
            cantidad: ad.cantidad,
            precio_unitario_historico: ad.precio_unitario,
            subtotal: ad.subtotal
          });
        }
      }
      return detalles;
    }
    return db.memoryDb[nombreTabla] || [];
  }
}

// Obtener listado de tablas y cantidad de registros (Admin)
exports.getInfoTablas = async (req, res) => {
  try {
    const info = [];
    for (const t of TABLAS_SOPORTADAS) {
      const rows = await obtenerDatosTabla(t);
      info.push({ tabla: t, registros: rows.length });
    }
    return res.json({
      success: true,
      modo_bd: db.isPostgresConnected() ? 'PostgreSQL' : 'Memoria (memoryDb)',
      tablas: info
    });
  } catch (error) {
    console.error('Error al inspeccionar tablas:', error);
    return res.status(500).json({ success: false, message: 'Error al consultar tablas para backup.' });
  }
};

// Exportar backup completo o de una tabla puntual en .sql o .json (Admin)
exports.exportarBackup = async (req, res) => {
  try {
    const formato = (req.query.formato || 'json').toLowerCase();
    const tabla = req.query.tabla || 'TODAS';
    const fechaTag = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

    const tablasAExportar = tabla === 'TODAS' ? TABLAS_SOPORTADAS : [tabla];
    for (const t of tablasAExportar) {
      if (!TABLAS_SOPORTADAS.includes(t)) {
        return res.status(400).json({ success: false, message: `Tabla "${t}" inválida.` });
      }
    }

    const dumpObj = {};
    for (const t of tablasAExportar) {
      dumpObj[t] = await obtenerDatosTabla(t);
    }

    if (formato === 'sql') {
      const lineas = [
        '-- ============================================================================',
        `-- BACKUP DE BASE DE DATOS - RomaEventos`,
        `-- FECHA DE GENERACION: ${new Date().toISOString()}`,
        `-- ORIGEN: ${db.isPostgresConnected() ? 'PostgreSQL' : 'Memoria (Dev/Cloud)'}`,
        `-- ALCANCE: ${tabla}`,
        '-- ============================================================================',
        ''
      ];

      for (const t of tablasAExportar) {
        const rows = dumpObj[t];
        lineas.push(`-- Tabla: ${t} (${rows.length} registros)`);
        if (rows.length > 0) {
          for (const row of rows) {
            // Filtrar campos anidados que no son columnas SQL planas (ej. 'adicionales' en memoryDb.reservas)
            const cols = Object.keys(row).filter(k => k !== 'adicionales');
            const vals = cols.map(c => escapeSqlValue(row[c]));
            lineas.push(`INSERT INTO ${t} (${cols.join(', ')}) VALUES (${vals.join(', ')}) ON CONFLICT DO NOTHING;`);
          }
        }
        lineas.push('');
      }

      const sqlContent = lineas.join('\n');
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename=Backup_RomaEventos_${tabla}_${fechaTag}.sql`);
      return res.send(sqlContent);
    }

    const jsonPayload = {
      sistema: 'RomaEventos',
      fecha_backup: new Date().toISOString(),
      origen: db.isPostgresConnected() ? 'PostgreSQL' : 'memoryDb',
      alcance: tabla,
      tablas: dumpObj
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=Backup_RomaEventos_${tabla}_${fechaTag}.json`);
    return res.send(JSON.stringify(jsonPayload, null, 2));
  } catch (error) {
    console.error('Error al exportar backup:', error);
    return res.status(500).json({ success: false, message: 'Error al generar el archivo de backup.' });
  }
};

// Restaurar datos desde un archivo de backup .json (Admin)
exports.restaurarBackup = async (req, res) => {
  try {
    const { tablas } = req.body;
    if (!tablas || typeof tablas !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'El archivo de backup no tiene el formato JSON válido (propiedad "tablas" faltante).'
      });
    }

    const restauradas = [];

    if (!db.isPostgresConnected()) {
      for (const t of Object.keys(tablas)) {
        if (TABLAS_SOPORTADAS.includes(t) && Array.isArray(tablas[t]) && t !== 'detalle_reserva_adicionales' && t !== 'detalle_presupuesto_adicionales') {
          db.memoryDb[t] = tablas[t];
          restauradas.push(`${t} (${tablas[t].length})`);
        }
      }
      db.saveMemoryDb();
    } else {
      for (const t of TABLAS_SOPORTADAS) {
        const rows = tablas[t];
        if (!Array.isArray(rows) || rows.length === 0) continue;
        for (const row of rows) {
          const cols = Object.keys(row).filter(k => k !== 'adicionales');
          if (cols.length === 0) continue;
          const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(', ');
          const values = cols.map(c => row[c]);
          await db.query(
            `INSERT INTO ${t} (${cols.join(', ')}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`,
            values
          );
        }
        restauradas.push(`${t} (${rows.length})`);
      }
    }

    return res.json({
      success: true,
      message: `Backup restaurado correctamente. Tablas procesadas: ${restauradas.join(', ')}.`,
      restauradas
    });
  } catch (error) {
    console.error('Error al restaurar backup:', error);
    return res.status(500).json({ success: false, message: 'Error al restaurar el backup: ' + error.message });
  }
};
