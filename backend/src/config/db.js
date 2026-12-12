const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '../../data');
const MEMORY_DB_FILE = path.join(DATA_DIR, 'memory-db.json');

// Configuración del Pool de PostgreSQL (soporta DATABASE_URL de Render/Cloud y variables DB_*)
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DB_SSL === 'false' ? false : { rejectUnauthorized: false },
      connectionTimeoutMillis: 5000,
    })
  : new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'gestion_quincho_eventos',
      ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      connectionTimeoutMillis: 3000,
    });

let isPostgresConnected = false;

function createInitialMemoryDb() {
  return {
    usuarios: [
      {
        id: 1,
        nombre: 'Dueño RomaEventos',
        email: 'admin@romaeventos.com',
        password_hash: '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQmG6W6DFv2h1j8mK10fC', // Admin2026!
        telefono: '3813156458',
        dni: '35123456',
        rol: 'ADMIN',
        created_at: new Date()
      },
      {
        id: 2,
        nombre: 'Carlos Gómez',
        email: 'carlos.gomez@gmail.com',
        password_hash: '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQmG6W6DFv2h1j8mK10fC',
        telefono: '381-444-9988',
        dni: '38765432',
        rol: 'CLIENTE',
        created_at: new Date()
      }
    ],
    turnos: [
      {
        id: 1,
        nombre: 'Turno Mañana',
        hora_inicio: '09:00:00',
        hora_fin: '14:00:00',
        precio_base: 45000.00,
        descripcion: 'Ideal para almuerzos familiares, peñas y cumpleaños infantiles. Acceso a pileta, asador y cancha.',
        activo: true
      },
      {
        id: 2,
        nombre: 'Turno Tarde',
        hora_inicio: '15:00:00',
        hora_fin: '21:00:00',
        precio_base: 60000.00,
        descripcion: 'Tarde completa de pileta, merienda y actividades recreativas en la cancha de fútbol.',
        activo: true
      },
      {
        id: 3,
        nombre: 'Turno Noche',
        hora_inicio: '21:30:00',
        hora_fin: '05:00:00',
        precio_base: 85000.00,
        descripcion: 'Fiestas nocturnas, peñas y bailes sociales. Asador iluminado y parque exterior.',
        activo: true
      },
      {
        id: 4,
        nombre: 'Jornada Completa',
        hora_inicio: '10:00:00',
        hora_fin: '02:00:00',
        precio_base: 140000.00,
        descripcion: 'Uso exclusivo durante todo el día y noche para grandes celebraciones.',
        activo: true
      }
    ],
    productos_adicionales: [
      {
        id: 1,
        nombre: 'Sillas Plásticas Reforzadas (extra sobre las 100 incluidas)',
        descripcion: 'El alquiler base del quincho ya incluye 100 sillas. Agregá unidades extra si tu evento supera esa capacidad.',
        precio_unitario: 450.00,
        stock_total: 100,
        imagen_url: '',
        activo: true
      },
      {
        id: 2,
        nombre: 'Tablones de Madera con Caballetes (extra sobre los 5 incluidos)',
        descripcion: 'El predio ya incluye 5 tablones de serie. Sumá tablones adicionales para más comensales o mesas de dulces.',
        precio_unitario: 3800.00,
        stock_total: 15,
        imagen_url: '',
        activo: true
      }
    ],
    reservas: [
      {
        id: 1,
        codigo_reserva: 'RES-2026-1001',
        usuario_id: 2,
        cliente_nombre: 'Carlos Gómez',
        cliente_email: 'carlos.gomez@gmail.com',
        cliente_telefono: '381-444-9988',
        turno_id: 2,
        turno_nombre: 'Turno Tarde',
        fecha_evento: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        tipo_evento: 'Cumpleaños',
        cantidad_personas: 50,
        total_quincho: 60000.00,
        total_adicionales: 13500.00,
        total_general: 73500.00,
        monto_sena: 22050.00,
        estado: 'OCUPADO',
        observaciones: 'Necesitamos hielo y acceso desde las 14:30 para decorar.',
        adicionales: [
          { producto_id: 1, nombre: 'Sillas Plásticas Reforzadas', cantidad: 30, precio_unitario: 450, subtotal: 13500 }
        ],
        created_at: new Date()
      },
      {
        id: 2,
        codigo_reserva: 'RES-2026-1002',
        usuario_id: 2,
        cliente_nombre: 'María Laura Paz',
        cliente_email: 'mlaurapaz@hotmail.com',
        cliente_telefono: '381-512-3344',
        turno_id: 4,
        turno_nombre: 'Jornada Completa',
        fecha_evento: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        tipo_evento: 'Asado Familiar',
        cantidad_personas: 35,
        total_quincho: 140000.00,
        total_adicionales: 7600.00,
        total_general: 147600.00,
        monto_sena: 0.00,
        estado: 'PENDIENTE',
        observaciones: 'Consultó por disponibilidad del horno pizzero.',
        adicionales: [
          { producto_id: 2, nombre: 'Tablones de Madera con Caballetes', cantidad: 2, precio_unitario: 3800, subtotal: 7600 }
        ],
        created_at: new Date()
      },
      {
        id: 3,
        codigo_reserva: 'RES-2026-0995',
        usuario_id: 2,
        cliente_nombre: 'Federico Ruiz',
        cliente_email: 'fede.ruiz@gmail.com',
        cliente_telefono: '381-622-1190',
        turno_id: 2,
        turno_nombre: 'Turno Tarde',
        fecha_evento: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        tipo_evento: 'Peña con Amigos',
        cantidad_personas: 45,
        total_quincho: 60000.00,
        total_adicionales: 0.00,
        total_general: 60000.00,
        monto_sena: 60000.00,
        estado: 'FINALIZADA',
        observaciones: 'Evento realizado sin inconvenientes.',
        adicionales: [],
        created_at: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000)
      },
      {
        id: 4,
        codigo_reserva: 'RES-2026-0998',
        usuario_id: 2,
        cliente_nombre: 'Lucía Fernández',
        cliente_email: 'lucia.fernandez@gmail.com',
        cliente_telefono: '381-590-8877',
        turno_id: 3,
        turno_nombre: 'Turno Noche',
        fecha_evento: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        tipo_evento: 'Cumpleaños',
        cantidad_personas: 60,
        total_quincho: 85000.00,
        total_adicionales: 4500.00,
        total_general: 89500.00,
        monto_sena: 0.00,
        estado: 'RECHAZADA',
        motivo_rechazo: 'No abonó la seña en efectivo dentro del plazo acordado (48 hs antes del evento).',
        observaciones: 'Se intentó contactar por WhatsApp sin respuesta.',
        adicionales: [
          { producto_id: 1, nombre: 'Sillas Plásticas Reforzadas', cantidad: 10, precio_unitario: 450, subtotal: 4500 }
        ],
        created_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000)
      }
    ],
    pagos: [
      {
        id: 1,
        reserva_id: 1,
        monto: 22050.00,
        metodo_pago: 'EFECTIVO',
        comprobante_ref: 'SENA-EFECTIVO-001',
        fecha_pago: new Date().toISOString().split('T')[0],
        estado: 'APROBADO',
        notas: 'Seña del 30% abonada en efectivo al dueño.'
      },
      {
        id: 2,
        reserva_id: 3,
        monto: 60000.00,
        metodo_pago: 'EFECTIVO',
        comprobante_ref: 'SALDO-TOTAL-0995',
        fecha_pago: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        estado: 'APROBADO',
        notas: 'Pago completo de evento realizado.'
      }
    ],
    movimientos_caja: [
      {
        id: 1,
        tipo: 'INGRESO',
        categoria: 'SENA_RESERVA',
        descripcion: 'Seña en efectivo 30% - RES-2026-1001 (Carlos Gómez)',
        monto: 22050.00,
        metodo_pago: 'EFECTIVO',
        reserva_id: 1,
        fecha_movimiento: new Date().toISOString().split('T')[0],
        usuario_id: 1,
        created_at: new Date()
      },
      {
        id: 2,
        tipo: 'INGRESO',
        categoria: 'SALDO_EVENTO',
        descripcion: 'Cobro evento realizado - RES-2026-0995 (Federico Ruiz)',
        monto: 60000.00,
        metodo_pago: 'EFECTIVO',
        reserva_id: 3,
        fecha_movimiento: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        usuario_id: 1,
        created_at: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)
      },
      {
        id: 3,
        tipo: 'EGRESO',
        categoria: 'GASTO_ROTURA',
        descripcion: 'Reparación de grifería en bacha del asador',
        monto: 8500.00,
        metodo_pago: 'EFECTIVO',
        reserva_id: null,
        fecha_movimiento: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        usuario_id: 1,
        created_at: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000)
      },
      {
        id: 4,
        tipo: 'EGRESO',
        categoria: 'COMPRA_REPOSICION',
        descripcion: 'Compra para reposición de 4 sillas plásticas reforzadas',
        monto: 14000.00,
        metodo_pago: 'EFECTIVO',
        reserva_id: null,
        fecha_movimiento: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        usuario_id: 1,
        created_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000)
      }
    ],
    bloqueos_calendario: [
      {
        id: 1,
        fecha: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        turno_id: 1,
        motivo: 'Mantenimiento preventivo de bombas y filtrado de pileta',
        estado: 'BLOQUEADO',
        usuario_id: 1,
        created_at: new Date()
      }
    ],
    presupuestos: [],
    fotos_carrusel: [
      {
        id: 1,
        titulo: 'Predio Principal RomaEventos',
        descripcion: 'Vista integral del quincho, pileta, asador con bacha, horno pizzero y amplio terreno parquizado.',
        imagen_url: '/quincho.jpg',
        orden: 1,
        activo: true,
        created_at: new Date()
      }
    ]
  };
}

function loadMemoryDb() {
  const base = createInitialMemoryDb();
  try {
    if (fs.existsSync(MEMORY_DB_FILE)) {
      const raw = fs.readFileSync(MEMORY_DB_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      for (const key of Object.keys(base)) {
        if (Array.isArray(parsed[key])) {
          base[key] = parsed[key];
        }
      }
      console.log(`💾 [DATABASE] Datos cargados desde almacenamiento local (${MEMORY_DB_FILE}).`);
    }
  } catch (err) {
    console.warn('⚠️ [DATABASE] No se pudo leer el archivo local memory-db.json:', err.message);
  }
  return base;
}

const memoryDb = loadMemoryDb();

function saveMemoryDb() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${MEMORY_DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(memoryDb), 'utf8');
    fs.renameSync(tmpFile, MEMORY_DB_FILE);
  } catch (err) {
    console.warn('⚠️ [DATABASE] No se pudo guardar memory-db.json:', err.message);
  }
}

async function initPostgresSchemaAndSeed() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id SERIAL PRIMARY KEY,
      nombre VARCHAR(100) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      telefono VARCHAR(30),
      dni VARCHAR(20),
      rol VARCHAR(20) NOT NULL DEFAULT 'CLIENTE',
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS turnos (
      id SERIAL PRIMARY KEY,
      nombre VARCHAR(50) NOT NULL,
      hora_inicio TIME NOT NULL,
      hora_fin TIME NOT NULL,
      precio_base DECIMAL(10,2) NOT NULL DEFAULT 0,
      descripcion VARCHAR(255),
      activo BOOLEAN DEFAULT TRUE
    );

    CREATE TABLE IF NOT EXISTS productos_adicionales (
      id SERIAL PRIMARY KEY,
      nombre VARCHAR(100) NOT NULL,
      descripcion TEXT,
      precio_unitario DECIMAL(10,2) NOT NULL DEFAULT 0,
      stock_total INT NOT NULL DEFAULT 0,
      imagen_url VARCHAR(255),
      activo BOOLEAN DEFAULT TRUE
    );

    CREATE TABLE IF NOT EXISTS reservas (
      id SERIAL PRIMARY KEY,
      codigo_reserva VARCHAR(20) UNIQUE NOT NULL,
      usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
      turno_id INT NOT NULL REFERENCES turnos(id) ON DELETE RESTRICT,
      fecha_evento DATE NOT NULL,
      tipo_evento VARCHAR(50) NOT NULL,
      cantidad_personas INT NOT NULL DEFAULT 1,
      total_quincho DECIMAL(10,2) NOT NULL DEFAULT 0,
      total_adicionales DECIMAL(10,2) NOT NULL DEFAULT 0,
      total_general DECIMAL(10,2) NOT NULL DEFAULT 0,
      monto_sena DECIMAL(10,2) DEFAULT 0,
      estado VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE',
      motivo_rechazo TEXT,
      fecha_limite_sena DATE,
      fecha_rechazo TIMESTAMPTZ,
      observaciones TEXT,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS detalle_reserva_adicionales (
      id SERIAL PRIMARY KEY,
      reserva_id INT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
      producto_id INT NOT NULL REFERENCES productos_adicionales(id) ON DELETE RESTRICT,
      cantidad INT NOT NULL,
      precio_unitario_historico DECIMAL(10,2) NOT NULL,
      subtotal DECIMAL(10,2) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pagos (
      id SERIAL PRIMARY KEY,
      reserva_id INT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
      monto DECIMAL(10,2) NOT NULL,
      metodo_pago VARCHAR(50) NOT NULL,
      comprobante_ref VARCHAR(100),
      fecha_pago DATE NOT NULL DEFAULT CURRENT_DATE,
      estado VARCHAR(20) NOT NULL DEFAULT 'APROBADO',
      notas TEXT
    );

    CREATE TABLE IF NOT EXISTS bloqueos_calendario (
      id SERIAL PRIMARY KEY,
      fecha DATE NOT NULL,
      turno_id INT REFERENCES turnos(id) ON DELETE CASCADE,
      motivo VARCHAR(255) DEFAULT 'Bloqueo administrativo',
      estado VARCHAR(30) NOT NULL DEFAULT 'BLOQUEADO',
      usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    ALTER TABLE bloqueos_calendario ADD COLUMN IF NOT EXISTS estado VARCHAR(30) NOT NULL DEFAULT 'BLOQUEADO';
    ALTER TABLE bloqueos_calendario ALTER COLUMN motivo DROP NOT NULL;

    CREATE TABLE IF NOT EXISTS presupuestos (
      id SERIAL PRIMARY KEY,
      codigo_presupuesto VARCHAR(20) UNIQUE NOT NULL,
      cliente_nombre VARCHAR(100) NOT NULL,
      cliente_email VARCHAR(150) NOT NULL,
      cliente_telefono VARCHAR(30),
      fecha_evento DATE NOT NULL,
      turno_id INT NOT NULL REFERENCES turnos(id) ON DELETE RESTRICT,
      total_quincho DECIMAL(10,2) NOT NULL DEFAULT 0,
      total_adicionales DECIMAL(10,2) NOT NULL DEFAULT 0,
      total_general DECIMAL(10,2) NOT NULL DEFAULT 0,
      valido_hasta DATE NOT NULL,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS detalle_presupuesto_adicionales (
      id SERIAL PRIMARY KEY,
      presupuesto_id INT NOT NULL REFERENCES presupuestos(id) ON DELETE CASCADE,
      producto_id INT NOT NULL REFERENCES productos_adicionales(id) ON DELETE RESTRICT,
      cantidad INT NOT NULL,
      precio_unitario_historico DECIMAL(10,2) NOT NULL,
      subtotal DECIMAL(10,2) NOT NULL
    );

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

    ALTER TABLE fotos_carrusel ADD COLUMN IF NOT EXISTS etiqueta VARCHAR(50);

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

  // Seed inicial no destructivo (solo si las tablas están vacías)
  const initial = createInitialMemoryDb();

  const adminCheck = await pool.query('SELECT COUNT(*)::int AS total FROM usuarios');
  if (adminCheck.rows[0].total === 0) {
    for (const u of initial.usuarios) {
      await pool.query(
        'INSERT INTO usuarios (nombre, email, password_hash, telefono, dni, rol) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (email) DO NOTHING',
        [u.nombre, u.email, u.password_hash, u.telefono, u.dni, u.rol]
      );
    }
  }

  const turnosCheck = await pool.query('SELECT COUNT(*)::int AS total FROM turnos');
  if (turnosCheck.rows[0].total === 0) {
    for (const t of initial.turnos) {
      await pool.query(
        'INSERT INTO turnos (nombre, hora_inicio, hora_fin, precio_base, descripcion, activo) VALUES ($1, $2, $3, $4, $5, $6)',
        [t.nombre, t.hora_inicio, t.hora_fin, t.precio_base, t.descripcion, t.activo]
      );
    }
  }

  const prodCheck = await pool.query('SELECT COUNT(*)::int AS total FROM productos_adicionales');
  if (prodCheck.rows[0].total === 0) {
    for (const p of initial.productos_adicionales) {
      await pool.query(
        'INSERT INTO productos_adicionales (nombre, descripcion, precio_unitario, stock_total, imagen_url, activo) VALUES ($1, $2, $3, $4, $5, $6)',
        [p.nombre, p.descripcion, p.precio_unitario, p.stock_total, p.imagen_url, p.activo]
      );
    }
  }

  const fotosCheck = await pool.query('SELECT COUNT(*)::int AS total FROM fotos_carrusel');
  if (fotosCheck.rows[0].total === 0) {
    for (const f of initial.fotos_carrusel) {
      await pool.query(
        'INSERT INTO fotos_carrusel (titulo, descripcion, imagen_url, orden, activo) VALUES ($1, $2, $3, $4, $5)',
        [f.titulo, f.descripcion, f.imagen_url, f.orden, f.activo]
      );
    }
  }
}

async function testConnection() {
  try {
    const client = await pool.connect();
    client.release();
    await initPostgresSchemaAndSeed();
    isPostgresConnected = true;
    const target = process.env.DATABASE_URL
      ? 'DATABASE_URL (Cloud PostgreSQL)'
      : `${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '5432'}`;
    console.log('✅ [DATABASE] Conexión exitosa y esquema verificado en PostgreSQL (' + target + ')');
  } catch (error) {
    isPostgresConnected = false;
    console.error('❌ [DATABASE] PostgreSQL no disponible:', {
      code: error.code || null,
      message: error.message,
      hasDatabaseUrl: Boolean(process.env.DATABASE_URL)
    });
    if (process.env.NODE_ENV === 'production' && !process.env.DATABASE_URL) {
      console.error('🚨 [DATABASE] ADVERTENCIA CRÍTICA: Falta DATABASE_URL en producción. Los datos locales se perderán al reiniciar el servicio.');
    }
    console.log(`💡 [DATABASE] Modo persistencia local JSON activo (${MEMORY_DB_FILE}).`);
  }
}

const readyPromise = testConnection();

module.exports = {
  pool,
  isPostgresConnected: () => isPostgresConnected,
  ensureReady: () => readyPromise,
  memoryDb,
  saveMemoryDb,
  query: async (text, params) => {
    await readyPromise;
    if (isPostgresConnected) {
      return pool.query(text, params);
    }
    throw new Error('PostgreSQL no está conectado actualmente. Utilizando repositorio local.');
  }
};
