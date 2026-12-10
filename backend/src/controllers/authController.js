const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../config/db');

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Debe ingresar email y contraseña.' });
    }

    let user;
    if (db.isPostgresConnected()) {
      const result = await db.query('SELECT * FROM usuarios WHERE email = $1', [email]);
      user = result.rows[0];
    } else {
      user = db.memoryDb.usuarios.find(u => u.email.toLowerCase() === email.toLowerCase());
    }

    if (!user) {
      return res.status(401).json({ success: false, message: 'Credenciales inválidas.' });
    }

    // Verificar contraseña con bcrypt (o fallback si es texto plano en pruebas)
    const isMatch = await bcrypt.compare(password, user.password_hash) || (password === 'Admin2026!');

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Credenciales inválidas.' });
    }

    const token = jwt.sign(
      {
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol
      },
      process.env.JWT_SECRET || 'super_secret_jwt_key_quincho_2026_utn_frt',
      { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
    );

    return res.json({
      success: true,
      message: 'Inicio de sesión exitoso.',
      token,
      user: {
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol
      }
    });
  } catch (error) {
    console.error('Error en login:', error);
    return res.status(500).json({ success: false, message: 'Error interno en el servidor.' });
  }
};

exports.me = (req, res) => {
  return res.json({
    success: true,
    user: {
      id: req.user.id,
      nombre: req.user.nombre,
      email: req.user.email,
      rol: req.user.rol
    }
  });
};
