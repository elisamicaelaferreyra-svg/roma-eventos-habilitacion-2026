const express = require('express');
const cors = require('cors');
require('dotenv').config();
const db = require('./config/db');
const { isCloudinaryConfigured } = require('./config/cloudinary');

const authRoutes = require('./routes/authRoutes');
const turnosRoutes = require('./routes/turnosRoutes');
const productosRoutes = require('./routes/productosRoutes');
const presupuestosRoutes = require('./routes/presupuestosRoutes');
const calendarioRoutes = require('./routes/calendarioRoutes');
const reservasRoutes = require('./routes/reservasRoutes');
const fotosRoutes = require('./routes/fotosRoutes');
const cajaRoutes = require('./routes/cajaRoutes');
const backupRoutes = require('./routes/backupRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Middlewares globales
app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ limit: '25mb', extended: true }));

// Logging de peticiones
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString().slice(11, 19)}] ${req.method} ${req.originalUrl}`);
  next();
});

// Garantizar que la BD terminó de conectar e inicializar tablas antes de atender la API
app.use('/api', async (req, res, next) => {
  try {
    await db.ensureReady();
  } catch {
    // Continuar con fallback local
  }
  next();
});

// Rutas de la API
app.use('/api/auth', authRoutes);
app.use('/api/turnos', turnosRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/presupuestos', presupuestosRoutes);
app.use('/api/calendario', calendarioRoutes);
app.use('/api/reservas', reservasRoutes);
app.use('/api/fotos', fotosRoutes);
app.use('/api/caja', cajaRoutes);
app.use('/api/backup', backupRoutes);

// Endpoint de salud
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    app: 'RomaEventos - Sistema Web de Gestión y Alquiler',
    author: 'Elisa Micaela Ferreyra - Habilitación Profesional 2026',
    storage: db.isPostgresConnected() ? 'postgres' : 'json-file',
    cloudinary: isCloudinaryConfigured(),
    timestamp: new Date()
  });
});

// Middleware de manejo de errores
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({
      success: false,
      message: 'El archivo o petición supera el límite permitido de 25 MB.'
    });
  }
  console.error('Error no controlado:', err);
  res.status(500).json({ success: false, message: 'Ocurrió un error en el servidor.' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`🎉 Servidor Backend activo en http://localhost:${PORT}`);
    console.log(`📌 API disponible en http://localhost:${PORT}/api/health`);
    console.log(`=======================================================`);
  });
}

module.exports = app;
