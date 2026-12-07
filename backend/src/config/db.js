const { Pool } = require('pg');
require('dotenv').config();

// Configuración del Pool de PostgreSQL
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'gestion_quincho_eventos',
  connectionTimeoutMillis: 3000,
});

let isPostgresConnected = false;

// Estado en memoria para desarrollo/demostración inmediata si PostgreSQL no está iniciado
const memoryDb = {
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
      descripcion: 'Sillas apilables de polipropileno de alta resistencia adicionales a las 100 incluidas en el alquiler.',
      precio_unitario: 450.00,
      stock_total: 100,
      imagen_url: 'https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=400&q=80',
      activo: true
    },
    {
      id: 2,
      nombre: 'Tablones de Madera (extra sobre los 5 incluidos)',
      descripcion: 'Tablones de madera maciza adicionales a los 5 incluidos en el alquiler base del quincho.',
      precio_unitario: 3800.00,
      stock_total: 15,
      imagen_url: 'https://images.unsplash.com/photo-1530018607912-eff2daa1bac4?auto=format&fit=crop&w=400&q=80',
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
      fecha_evento: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      tipo_evento: 'Cumpleaños de 15',
      cantidad_personas: 60,
      total_quincho: 60000.00,
      total_adicionales: 13500.00,
      total_general: 73500.00,
      monto_sena: 22050.00,
      estado: 'OCUPADO',
      observaciones: 'Evento familiar con uso de pileta, horno pizzero y asador.',
      adicionales: [
        { producto_id: 1, nombre: 'Sillas Plásticas Reforzadas (extra sobre las 100 incluidas)', cantidad: 30, precio_unitario: 450, subtotal: 13500 }
      ],
      created_at: new Date()
    },
    {
      id: 2,
      codigo_reserva: 'RES-2026-1002',
      usuario_id: 2,
      cliente_nombre: 'Mariana López',
      cliente_email: 'mariana.lopez@gmail.com',
      cliente_telefono: '381-678-1122',
      turno_id: 3,
      fecha_evento: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      tipo_evento: 'Reunión de Egresados',
      cantidad_personas: 45,
      total_quincho: 85000.00,
      total_adicionales: 11400.00,
      total_general: 96400.00,
      monto_sena: 0.00,
      estado: 'PENDIENTE',
      observaciones: 'Requiere iluminación en asador y parque. Pendiente de pago de seña en efectivo.',
      adicionales: [
        { producto_id: 2, nombre: 'Tablones de Madera (extra sobre los 5 incluidos)', cantidad: 3, precio_unitario: 3800, subtotal: 11400 }
      ],
      created_at: new Date()
    }
  ],
  pagos: [
    {
      id: 1,
      reserva_id: 1,
      monto: 25000.00,
      metodo_pago: 'TRANSFERENCIA',
      comprobante_ref: 'TRANSF-BANCARIA-88910',
      fecha_pago: new Date().toISOString().split('T')[0],
      estado: 'APROBADO',
      notas: 'Seña del 30% acreditada en cuenta.'
    }
  ],
  bloqueos_calendario: [
    {
      id: 1,
      fecha: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      turno_id: 1,
      motivo: 'Mantenimiento preventivo de bombas y filtrado de pileta',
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
    },
    {
      id: 2,
      titulo: 'Pileta de Uso Recreativo',
      descripcion: 'Pileta con agua cristalina, solárium y sector seguro incluido en tu alquiler.',
      imagen_url: 'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?w=1200&auto=format&fit=crop&q=80',
      orden: 2,
      activo: true,
      created_at: new Date()
    },
    {
      id: 3,
      titulo: 'Asador Techado con Bacha y Horno Pizzero',
      descripcion: 'Parrilla amplia con bacha de agua y horno pizzero incluido para cocinar en tu evento.',
      imagen_url: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=1200&auto=format&fit=crop&q=80',
      orden: 3,
      activo: true,
      created_at: new Date()
    },
    {
      id: 4,
      titulo: 'Cancha de Fútbol & Estacionamiento Amplio',
      descripcion: 'Cancha de césped natural y terreno amplio dentro del predio para estacionamiento cómodo y seguro.',
      imagen_url: 'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=1200&auto=format&fit=crop&q=80',
      orden: 4,
      activo: true,
      created_at: new Date()
    },
    {
      id: 5,
      titulo: '100 Sillas y 5 Tablones Incluidos',
      descripcion: 'Tu alquiler ya incluye 100 sillas, 5 tablones y 1 horno pizzero. Si necesitás más, podés sumar adicionales.',
      imagen_url: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=1200&auto=format&fit=crop&q=80',
      orden: 5,
      activo: true,
      created_at: new Date()
    }
  ]
};

// Probar conexión a PostgreSQL al inicio
async function testConnection() {
  try {
    const client = await pool.connect();
    isPostgresConnected = true;
    client.release();
    console.log('✅ [DATABASE] Conexión exitosa a PostgreSQL en ' + process.env.DB_HOST + ':' + process.env.DB_PORT);
  } catch (error) {
    isPostgresConnected = false;
    console.warn('⚠️ [DATABASE] No se pudo conectar a PostgreSQL localmente (' + error.message + ').');
    console.log('💡 [DATABASE] Modo In-Memory / Dev activo: el sistema funcionará 100% de manera interactiva con datos semilla predefinidos.');
  }
}

testConnection();

module.exports = {
  pool,
  isPostgresConnected: () => isPostgresConnected,
  memoryDb,
  query: async (text, params) => {
    if (isPostgresConnected) {
      return pool.query(text, params);
    }
    throw new Error('PostgreSQL no está conectado actualmente. Utilizando repositorio en memoria.');
  }
};
