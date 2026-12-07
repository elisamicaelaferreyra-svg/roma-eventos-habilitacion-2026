const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'gestion_quincho_eventos'
});

async function initDatabase() {
  console.log('🚀 Iniciando configuración de base de datos PostgreSQL...');
  try {
    const client = await pool.connect();
    console.log('✅ Conectado a PostgreSQL.');

    const schemaPath = path.join(__dirname, 'schema.sql');
    const seedPath = path.join(__dirname, 'seed.sql');

    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    console.log('📄 Ejecutando schema.sql (creación de 8 tablas relacionales)...');
    await client.query(schemaSql);
    console.log('✅ Tablas creadas con éxito.');

    const seedSql = fs.readFileSync(seedPath, 'utf8');
    console.log('🌱 Ejecutando seed.sql (inserción de turnos, adicionales y administrador)...');
    await client.query(seedSql);
    console.log('✅ Datos iniciales cargados con éxito.');

    client.release();
    console.log('🎉 ¡Base de datos inicializada y lista para producción!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error al inicializar la base de datos:', error.message);
    process.exit(1);
  }
}

initDatabase();
