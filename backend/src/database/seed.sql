-- ============================================================================
-- DATOS SEMILLA (SEED DATA)
-- PROYECTO: Sistema Web de Gestión, Cotización y Reserva de Quincho
-- HABILITACIÓN PROFESIONAL 2026 - UTN FRT
-- ============================================================================

-- 1. Turnos Base Configurables
INSERT INTO turnos (nombre, hora_inicio, hora_fin, precio_base, descripcion, activo) VALUES
('Turno Mañana', '09:00:00', '14:00:00', 45000.00, 'Ideal para almuerzos familiares, peñas y cumpleaños infantiles. Acceso a pileta, asador y cancha.', TRUE),
('Turno Tarde', '15:00:00', '21:00:00', 60000.00, 'Tarde completa de pileta, merienda y actividades recreativas en la cancha de fútbol.', TRUE),
('Turno Noche', '21:30:00', '05:00:00', 85000.00, 'Fiestas nocturnas, peñas y bailes sociales. Asador iluminado y parque exterior.', TRUE),
('Jornada Completa', '10:00:00', '02:00:00', 140000.00, 'Uso exclusivo durante todo el día y noche para grandes celebraciones.', TRUE);

-- 2. Mobiliario Adicional Alquilable (extra sobre las 100 sillas y 5 tablones ya incluidos)
INSERT INTO productos_adicionales (nombre, descripcion, precio_unitario, stock_total, imagen_url, activo) VALUES
('Sillas Plásticas Reforzadas (extra sobre las 100 incluidas)', 'Sillas apilables de polipropileno adicionales a las 100 sillas incluidas en el alquiler.', 450.00, 100, 'https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=400&q=80', TRUE),
('Tablones de Madera (extra sobre los 5 incluidos)', 'Tablones de madera maciza adicionales a los 5 tablones incluidos en el alquiler base.', 3800.00, 15, 'https://images.unsplash.com/photo-1530018607912-eff2daa1bac4?auto=format&fit=crop&w=400&q=80', TRUE);

-- 3. Usuario Administrador / Dueño por Defecto (Email: admin@romaeventos.com | Password: Admin2026!)
INSERT INTO usuarios (nombre, email, password_hash, telefono, dni, rol) VALUES
('Dueño RomaEventos', 'admin@romaeventos.com', '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQmG6W6DFv2h1j8mK10fC', '3813156458', '35123456', 'ADMIN'),
('Carlos Gómez', 'carlos.gomez@gmail.com', '$2b$10$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQmG6W6DFv2h1j8mK10fC', '381-444-9988', '38765432', 'CLIENTE');

-- 4. Reservas de Muestra (para visualización inicial en calendario, reportes y dashboard)
INSERT INTO reservas (codigo_reserva, usuario_id, turno_id, fecha_evento, tipo_evento, cantidad_personas, total_quincho, total_adicionales, total_general, monto_sena, estado, motivo_rechazo, fecha_limite_sena, observaciones) VALUES
('RES-2026-1001', 2, 2, CURRENT_DATE + INTERVAL '5 days', 'Cumpleaños de 15', 60, 60000.00, 13500.00, 73500.00, 22050.00, 'OCUPADO', NULL, CURRENT_DATE + INTERVAL '2 days', 'Evento familiar con uso de pileta, horno pizzero y asador.'),
('RES-2026-1002', 2, 3, CURRENT_DATE + INTERVAL '12 days', 'Reunión de Egresados', 45, 85000.00, 11400.00, 96400.00, 0.00, 'PENDIENTE', NULL, CURRENT_DATE + INTERVAL '3 days', 'Requiere iluminación en asador y parque. Pendiente de pago de seña en efectivo.'),
('RES-2026-0995', 2, 2, CURRENT_DATE - INTERVAL '6 days', 'Cumpleaños Infantil', 50, 60000.00, 0.00, 60000.00, 60000.00, 'FINALIZADA', NULL, CURRENT_DATE - INTERVAL '10 days', 'Evento realizado con normalidad y depósito de garantía devuelto.'),
('RES-2026-0998', 2, 1, CURRENT_DATE - INTERVAL '2 days', 'Bautismo', 40, 45000.00, 4500.00, 49500.00, 0.00, 'RECHAZADA', 'No abonó la seña en efectivo antes de la fecha límite establecida.', CURRENT_DATE - INTERVAL '5 days', 'Se liberó el turno automáticamente para otros clientes.');

-- 5. Pagos de Muestra
INSERT INTO pagos (reserva_id, monto, metodo_pago, comprobante_ref, fecha_pago, estado, notas) VALUES
(1, 22050.00, 'EFECTIVO', 'SENA-EFECTIVO-001', CURRENT_DATE, 'APROBADO', 'Seña del 30% abonada en efectivo al dueño.'),
(3, 60000.00, 'EFECTIVO', 'CANCELACION-TOTAL-0995', CURRENT_DATE - INTERVAL '6 days', 'APROBADO', 'Pago total del evento realizado.');

-- 8. Movimientos Iniciales de Caja (Ingresos y Gastos por Rotura / Reposición)
INSERT INTO movimientos_caja (tipo, categoria, descripcion, monto, metodo_pago, reserva_id, fecha_movimiento, usuario_id) VALUES
('INGRESO', 'SENA_RESERVA', 'Seña en efectivo 30% - RES-2026-1001 (Carlos Gómez)', 22050.00, 'EFECTIVO', 1, CURRENT_DATE, 1),
('INGRESO', 'SALDO_EVENTO', 'Cobro total evento realizado - RES-2026-0995', 60000.00, 'EFECTIVO', 3, CURRENT_DATE - INTERVAL '6 days', 1),
('EGRESO', 'GASTO_ROTURA', 'Reparación de grifería bacha del sector asador', 8500.00, 'EFECTIVO', NULL, CURRENT_DATE - INTERVAL '4 days', 1),
('EGRESO', 'COMPRA_REPOSICION', 'Compra para reposición de 4 sillas plásticas reforzadas', 14000.00, 'EFECTIVO', NULL, CURRENT_DATE - INTERVAL '1 day', 1);

-- 6. Bloqueo de Muestra
INSERT INTO bloqueos_calendario (fecha, turno_id, motivo, usuario_id) VALUES
(CURRENT_DATE + INTERVAL '2 days', 1, 'Mantenimiento preventivo de bombas y filtrado de pileta', 1);

-- 7. Fotos Iniciales del Carrusel
INSERT INTO fotos_carrusel (titulo, descripcion, imagen_url, orden, activo) VALUES
('Predio Principal RomaEventos', 'Vista integral del quincho, pileta, asador con bacha, horno pizzero y amplio terreno.', '/quincho.jpg', 1, TRUE),
('Pileta de Uso Recreativo', 'Pileta incluida en el alquiler para disfrutar en familia.', 'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?w=1200&auto=format&fit=crop&q=80', 2, TRUE),
('Asador Techado con Bacha y Horno Pizzero', 'Sector de asador con bacha de agua y horno pizzero incluido.', 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=1200&auto=format&fit=crop&q=80', 3, TRUE),
('Cancha de Fútbol & Estacionamiento Amplio', 'Cancha de césped natural y terreno amplio para estacionamiento.', 'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=1200&auto=format&fit=crop&q=80', 4, TRUE);
