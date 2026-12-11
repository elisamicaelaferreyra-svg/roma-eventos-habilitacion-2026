const multer = require('multer');

// Almacenamiento en memoria (nunca escribe archivos en el disco efímero de Render)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024 // 15 MB máximo
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      return cb(null, true);
    }
    return cb(new Error('Solo se permiten archivos de imagen (JPG, PNG, WEBP).'));
  }
});

// Middleware que procesa multipart/form-data ('imagen') con manejo de errores claro
function handleUploadImagen(req, res, next) {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }

  upload.single('imagen')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          success: false,
          etapa: 'upload',
          message: 'La imagen supera el tamaño máximo permitido de 15 MB.'
        });
      }
      return res.status(400).json({
        success: false,
        etapa: 'upload',
        message: err.message || 'Archivo de imagen inválido.'
      });
    }
    return next();
  });
}

module.exports = {
  handleUploadImagen
};
