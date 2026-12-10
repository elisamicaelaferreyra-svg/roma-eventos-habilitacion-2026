-- ============================================================================
-- PROYECTO: Sistema Web de Gestión, Cotización y Reserva de Quincho
-- ALUMNA: Elisa Micaela Ferreyra
-- HABILITACIÓN PROFESIONAL 2026 - UTN FRT
-- ============================================================================

-- Eliminar tablas previas en caso de reinicialización (respetando dependencias)
DROP TABLE IF EXISTS detalle_presupuesto_adicionales CASCADE;
DROP TABLE IF EXISTS presupuestos CASCADE;
DROP TABLE IF EXISTS bloqueos_calendario CASCADE;
DROP TABLE IF EXISTS pagos CASCADE;
DROP TABLE IF EXISTS detalle_reserva_adicionales CASCADE;
DROP TABLE IF EXISTS reservas CASCADE;
DROP TABLE IF EXISTS productos_adicionales CASCADE;
DROP TABLE IF EXISTS turnos CASCADE;
DROP TABLE IF EXISTS usuarios CASCADE;

-- 1. TABLA: usuarios
CREATE TABLE usuarios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    telefono VARCHAR(30),
    dni VARCHAR(20),
    rol VARCHAR(20) NOT NULL DEFAULT 'CLIENTE' CHECK (rol IN ('ADMIN', 'CLIENTE')),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. TABLA: turnos (Horarios y tarifas base editables por el administrador)
CREATE TABLE turnos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    precio_base DECIMAL(10,2) NOT NULL CHECK (precio_base >= 0),
    descripcion VARCHAR(255),
    activo BOOLEAN DEFAULT TRUE
);

-- 3. TABLA: productos_adicionales (Mobiliario y utilería alquilable)
CREATE TABLE productos_adicionales (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion TEXT,
    precio_unitario DECIMAL(10,2) NOT NULL CHECK (precio_unitario >= 0),
    stock_total INT NOT NULL DEFAULT 0 CHECK (stock_total >= 0),
    imagen_url VARCHAR(255),
    activo BOOLEAN DEFAULT TRUE
);

-- 4. TABLA: reservas (Registro central de eventos)
CREATE TABLE reservas (
    id SERIAL PRIMARY KEY,
    codigo_reserva VARCHAR(20) UNIQUE NOT NULL,
    usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    turno_id INT NOT NULL REFERENCES turnos(id) ON DELETE RESTRICT,
    fecha_evento DATE NOT NULL,
    tipo_evento VARCHAR(50) NOT NULL,
    cantidad_personas INT NOT NULL CHECK (cantidad_personas > 0),
    total_quincho DECIMAL(10,2) NOT NULL CHECK (total_quincho >= 0),
    total_adicionales DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (total_adicionales >= 0),
    total_general DECIMAL(10,2) NOT NULL CHECK (total_general >= 0),
    monto_sena DECIMAL(10,2) DEFAULT 0.00 CHECK (monto_sena >= 0),
    estado VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE' 
        CHECK (estado IN ('PENDIENTE', 'RESERVADO', 'OCUPADO', 'CONFIRMADA', 'CANCELADA', 'RECHAZADA', 'FINALIZADA')),
    motivo_rechazo TEXT,
    fecha_limite_sena DATE,
    fecha_rechazo TIMESTAMPTZ,
    observaciones TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. TABLA: detalle_reserva_adicionales (Mobiliario asignado a cada reserva)
CREATE TABLE detalle_reserva_adicionales (
    id SERIAL PRIMARY KEY,
    reserva_id INT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
    producto_id INT NOT NULL REFERENCES productos_adicionales(id) ON DELETE RESTRICT,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    precio_unitario_historico DECIMAL(10,2) NOT NULL CHECK (precio_unitario_historico >= 0),
    subtotal DECIMAL(10,2) NOT NULL CHECK (subtotal >= 0)
);

-- 6. TABLA: pagos (Registro de transacciones de seña y saldo)
CREATE TABLE pagos (
    id SERIAL PRIMARY KEY,
    reserva_id INT NOT NULL REFERENCES reservas(id) ON DELETE CASCADE,
    monto DECIMAL(10,2) NOT NULL CHECK (monto > 0),
    metodo_pago VARCHAR(50) NOT NULL CHECK (metodo_pago IN ('TRANSFERENCIA', 'EFECTIVO', 'MERCADO_PAGO')),
    comprobante_ref VARCHAR(100),
    fecha_pago DATE NOT NULL DEFAULT CURRENT_DATE,
    estado VARCHAR(20) NOT NULL DEFAULT 'APROBADO' CHECK (estado IN ('PENDIENTE', 'APROBADO', 'RECHAZADO')),
    notas TEXT
);

-- 7. TABLA: bloqueos_calendario (Inhabilitación por mantenimiento o uso particular, sin montos)
CREATE TABLE bloqueos_calendario (
    id SERIAL PRIMARY KEY,
    fecha DATE NOT NULL,
    turno_id INT REFERENCES turnos(id) ON DELETE CASCADE,
    motivo VARCHAR(255) DEFAULT 'Bloqueo administrativo',
    estado VARCHAR(30) NOT NULL DEFAULT 'BLOQUEADO',
    usuario_id INT REFERENCES usuarios(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. TABLA: presupuestos (Cotizaciones previas descargables)
CREATE TABLE presupuestos (
    id SERIAL PRIMARY KEY,
    codigo_presupuesto VARCHAR(20) UNIQUE NOT NULL,
    cliente_nombre VARCHAR(100) NOT NULL,
    cliente_email VARCHAR(150) NOT NULL,
    cliente_telefono VARCHAR(30),
    fecha_evento DATE NOT NULL,
    turno_id INT NOT NULL REFERENCES turnos(id) ON DELETE RESTRICT,
    total_quincho DECIMAL(10,2) NOT NULL CHECK (total_quincho >= 0),
    total_adicionales DECIMAL(10,2) NOT NULL DEFAULT 0.00 CHECK (total_adicionales >= 0),
    total_general DECIMAL(10,2) NOT NULL CHECK (total_general >= 0),
    valido_hasta DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. TABLA: detalle_presupuesto_adicionales (Detalle de mobiliario presupuestado)
CREATE TABLE detalle_presupuesto_adicionales (
    id SERIAL PRIMARY KEY,
    presupuesto_id INT NOT NULL REFERENCES presupuestos(id) ON DELETE CASCADE,
    producto_id INT NOT NULL REFERENCES productos_adicionales(id) ON DELETE RESTRICT,
    cantidad INT NOT NULL CHECK (cantidad > 0),
    precio_unitario_historico DECIMAL(10,2) NOT NULL CHECK (precio_unitario_historico >= 0),
    subtotal DECIMAL(10,2) NOT NULL CHECK (subtotal >= 0)
);

-- 10. TABLA: fotos_carrusel (Galería visual gestionable por el Administrador)
CREATE TABLE fotos_carrusel (
    id SERIAL PRIMARY KEY,
    titulo VARCHAR(150) NOT NULL,
    descripcion TEXT,
    imagen_url TEXT NOT NULL,
    orden INT NOT NULL DEFAULT 0,
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 11. TABLA: movimientos_caja (Administración de Caja: ingresos, gastos por rotura y reposición)
CREATE TABLE movimientos_caja (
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

-- Índices de optimización de rendimiento
CREATE INDEX idx_reservas_fecha_turno ON reservas(fecha_evento, turno_id);
CREATE INDEX idx_bloqueos_fecha ON bloqueos_calendario(fecha);
CREATE INDEX idx_reservas_codigo ON reservas(codigo_reserva);
CREATE INDEX idx_presupuestos_codigo ON presupuestos(codigo_presupuesto);
CREATE INDEX idx_caja_fecha ON movimientos_caja(fecha_movimiento);
