const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { PassThrough } = require('node:stream');
const http = require('node:http');
const jwt = require('jsonwebtoken');

// Entorno aislado antes de cargar la aplicación
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roma-exhaustive-'));
process.env.DATA_DIR = tempDir;
process.env.DB_HOST = '127.0.0.1';
process.env.DB_PORT = '59999';
process.env.NODE_ENV = 'test';

const app = require('../src/server');
const db = require('../src/config/db');

let adminToken = '';
let reservaTestId = null;
let reservaTestCodigo = '';
let bloqueoTestId = null;
let fotoTestId = null;
let cajaMovId = null;

// Ejecuta peticiones HTTP reales a través del pipeline completo de Express (sin abrir puertos TCP)
function req(endpoint, options = {}) {
  return new Promise((resolve) => {
    const method = (options.method || 'GET').toUpperCase();
    const rawBody = options.rawBuffer || options.body || '';
    const extraHeaders = Object.fromEntries(
      Object.entries(options.headers || {}).map(([k, v]) => [k.toLowerCase(), v])
    );
    const headers = {
      ...(options.omitContentType ? {} : { 'content-type': 'application/json' }),
      ...(rawBody ? { 'content-length': String(Buffer.byteLength(rawBody)) } : {}),
      ...extraHeaders
    };

    const socket = new PassThrough();
    socket.remoteAddress = '127.0.0.1';
    const mockReq = new http.IncomingMessage(socket);
    mockReq.method = method;
    mockReq.url = endpoint;
    mockReq.originalUrl = endpoint;
    mockReq.headers = headers;

    const mockRes = new http.ServerResponse(mockReq);
    const chunks = [];
    mockRes.write = (chunk, encoding, cb) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      if (typeof encoding === 'function') encoding();
      else if (typeof cb === 'function') cb();
      return true;
    };
    mockRes.end = (chunk, encoding, cb) => {
      if (chunk && typeof chunk !== 'function') {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      }
      mockRes.writableEnded = true;
      mockRes.emit('finish');
      if (typeof chunk === 'function') chunk();
      else if (typeof encoding === 'function') encoding();
      else if (typeof cb === 'function') cb();
      return mockRes;
    };

    mockRes.on('finish', () => {
      const buf = Buffer.concat(chunks);
      const text = buf.toString('utf8');
      const resHeaders = mockRes.getHeaders();
      const contentType = String(resHeaders['content-type'] || '');
      let json = null;
      if (!contentType.includes('application/pdf') && !contentType.includes('application/sql') && !contentType.includes('text/csv')) {
        try {
          json = JSON.parse(text);
        } catch {
          json = { raw: text };
        }
      }
      resolve({ status: mockRes.statusCode, headers: resHeaders, buffer: buf, text, json });
    });

    app(mockReq, mockRes);

    setImmediate(() => {
      if (rawBody) {
        mockReq.push(Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody));
      }
      mockReq.complete = true;
      mockReq.push(null);
    });
  });
}

function authHdr(token = adminToken) {
  return { Authorization: `Bearer ${token}` };
}

describe('Suite Exhaustiva - Sistema RomaEventos', () => {
  before(async () => {
    await db.ensureReady();
  });

  after(() => {
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  // MÓDULO 1: SALUD Y AUTENTICACIÓN
  it('TC-01: GET /api/health responde OK y reporta almacenamiento activo', async () => {
    const r = await req('/api/health');
    assert.equal(r.status, 200);
    assert.equal(r.json.status, 'OK');
    assert.ok(['postgres', 'json-file'].includes(r.json.storage));
  });

  it('TC-02: POST /api/auth/login rechaza credenciales inválidas o campos vacíos', async () => {
    const vacio = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: '', password: '' })
    });
    assert.equal(vacio.status, 400);

    const invalido = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@romaeventos.com', password: 'ClaveIncorrecta!' })
    });
    assert.equal(invalido.status, 401);
    assert.equal(invalido.json.success, false);
  });

  it('TC-03: POST /api/auth/login autentica al administrador y emite JWT válido', async () => {
    const r = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@romaeventos.com', password: 'Admin2026!' })
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.success, true);
    assert.equal(r.json.user.rol, 'ADMIN');
    assert.ok(r.json.token);
    adminToken = r.json.token;
  });

  it('TC-04: GET /api/auth/me protege /admin ante ausencia de token o rol CLIENTE', async () => {
    const sinToken = await req('/api/auth/me');
    assert.equal(sinToken.status, 401);

    const clienteToken = jwt.sign(
      { id: 2, email: 'cliente@test.com', rol: 'CLIENTE' },
      process.env.JWT_SECRET || 'super_secret_jwt_key_quincho_2026_utn_frt'
    );
    const comoCliente = await req('/api/auth/me', { headers: authHdr(clienteToken) });
    assert.equal(comoCliente.status, 403);

    const comoAdmin = await req('/api/auth/me', { headers: authHdr() });
    assert.equal(comoAdmin.status, 200);
    assert.equal(comoAdmin.json.user.rol, 'ADMIN');
  });

  // MÓDULO 2: TURNOS, ADICIONALES Y PRESUPUESTADOR
  it('TC-05: GET /api/turnos y /api/productos devuelven tarifas y mobiliario inicial', async () => {
    const t = await req('/api/turnos');
    assert.equal(t.status, 200);
    assert.ok(t.json.data.length >= 4);

    const p = await req('/api/productos');
    assert.equal(p.status, 200);
    assert.ok(p.json.data.length >= 2);
  });

  it('TC-06: POST /api/presupuestos/calcular calcula turno + adicionales + seña 30% exacta', async () => {
    const r = await req('/api/presupuestos/calcular', {
      method: 'POST',
      body: JSON.stringify({
        turno_id: 2, // Turno Tarde ($60.000)
        adicionales: [
          { producto_id: 1, cantidad: 10 }, // 10 x $450 = $4.500
          { producto_id: 2, cantidad: 2 }   // 2 x $3.800 = $7.600
        ]
      })
    });
    assert.equal(r.status, 200);
    assert.equal(r.json.data.total_quincho, 60000);
    assert.equal(r.json.data.total_adicionales, 12100);
    assert.equal(r.json.data.total_general, 72100);
    assert.equal(r.json.data.monto_sena_sugerido, 21630);
  });

  it('TC-07: POST /api/presupuestos/descargar-pdf genera un PDF válido', async () => {
    const r = await req('/api/presupuestos/descargar-pdf', {
      method: 'POST',
      body: JSON.stringify({
        cliente_nombre: 'Prueba PDF',
        fecha_evento: '2026-12-27',
        turno_id: 2,
        adicionales: [{ producto_id: 1, cantidad: 5 }]
      })
    });
    assert.equal(r.status, 200);
    assert.ok(r.text.startsWith('%PDF'));
  });

  it('TC-08: Endpoints de edición de turnos/adicionales exigen rol Admin y guardan cambios', async () => {
    const unauth = await req('/api/turnos/1', {
      method: 'PUT',
      body: JSON.stringify({ nombre: 'Turno Mañana', hora_inicio: '09:00:00', hora_fin: '14:00:00', precio_base: 46000 })
    });
    assert.equal(unauth.status, 401);

    const updTurno = await req('/api/turnos/1', {
      method: 'PUT',
      headers: authHdr(),
      body: JSON.stringify({ nombre: 'Turno Mañana', hora_inicio: '09:00:00', hora_fin: '14:00:00', precio_base: 46000, activo: true })
    });
    assert.equal(updTurno.status, 200);
    assert.equal(updTurno.json.data.precio_base, 46000);
  });

  // MÓDULO 3: VALIDACIONES ESTRICTAS Y RESERVAS
  it('TC-09: POST /api/reservas rechaza nombre con números, DNI inválido, email inválido y teléfono con letras', async () => {
    const base = {
      cliente_nombre: 'Juan Perez',
      cliente_dni: '35123456',
      cliente_email: 'juan@test.com',
      cliente_telefono: '3815551234',
      fecha_evento: '2026-12-28',
      turno_id: 2,
      tipo_evento: 'Cumpleaños',
      cantidad_personas: 30
    };

    const badNombre = await req('/api/reservas', { method: 'POST', body: JSON.stringify({ ...base, cliente_nombre: 'Juan 123' }) });
    assert.equal(badNombre.status, 400);

    const badDni = await req('/api/reservas', { method: 'POST', body: JSON.stringify({ ...base, cliente_dni: '11111111' }) });
    assert.equal(badDni.status, 400);

    const badEmail = await req('/api/reservas', { method: 'POST', body: JSON.stringify({ ...base, cliente_email: 'correo-mal' }) });
    assert.equal(badEmail.status, 400);

    const badTel = await req('/api/reservas', { method: 'POST', body: JSON.stringify({ ...base, cliente_telefono: '381555abcd' }) });
    assert.equal(badTel.status, 400);
  });

  it('TC-10: POST /api/reservas crea reserva válida e impide doble reserva o superposición con Jornada Completa', async () => {
    const crear = await req('/api/reservas', {
      method: 'POST',
      body: JSON.stringify({
        cliente_nombre: 'María González',
        cliente_dni: '34987654',
        cliente_email: 'maria@ejemplo.com',
        cliente_telefono: '3815557788',
        fecha_evento: '2026-12-28',
        turno_id: 2,
        tipo_evento: 'Cumpleaños',
        cantidad_personas: 45,
        adicionales: [{ producto_id: 1, cantidad: 10 }]
      })
    });
    assert.equal(crear.status, 201);
    assert.equal(crear.json.data.estado, 'PENDIENTE');
    assert.ok(crear.json.data.codigo_reserva.startsWith('RES-'));
    reservaTestId = crear.json.data.id;
    reservaTestCodigo = crear.json.data.codigo_reserva;

    // Intento duplicado mismo turno
    const dup = await req('/api/reservas', {
      method: 'POST',
      body: JSON.stringify({
        cliente_nombre: 'Otro Cliente',
        cliente_dni: '36111222',
        cliente_email: 'otro@ejemplo.com',
        cliente_telefono: '3815559900',
        fecha_evento: '2026-12-28',
        turno_id: 2,
        tipo_evento: 'Reunión',
        cantidad_personas: 20
      })
    });
    assert.equal(dup.status, 409);

    // Intento Jornada Completa sobre fecha con Turno Tarde ya reservado
    const superposicion = await req('/api/reservas', {
      method: 'POST',
      body: JSON.stringify({
        cliente_nombre: 'Otro Cliente',
        cliente_dni: '36111222',
        cliente_email: 'otro@ejemplo.com',
        cliente_telefono: '3815559900',
        fecha_evento: '2026-12-28',
        turno_id: 4,
        tipo_evento: 'Casamiento',
        cantidad_personas: 80
      })
    });
    assert.equal(superposicion.status, 409);
  });

  it('TC-11: Consulta pública por código y descarga PDF de comprobante funcionan correctamente', async () => {
    const porCodigo = await req(`/api/reservas/codigo/${reservaTestCodigo}`);
    assert.equal(porCodigo.status, 200);
    assert.equal(porCodigo.json.data.id, reservaTestId);

    const inexistente = await req('/api/reservas/codigo/RES-0000-0000');
    assert.equal(inexistente.status, 404);

    const pdf = await req(`/api/reservas/${reservaTestId}/pdf`);
    assert.equal(pdf.status, 200);
    assert.ok(pdf.text.startsWith('%PDF'));
  });

  // MÓDULO 4: REGLA CRÍTICA DE BLOQUEO DE FECHAS (SIN PISAR RESERVAS PREVIAS)
  it('TC-12: POST /api/calendario/bloquear IMPIDE bloquear turno o día completo si ya existe reserva previa', async () => {
    const bloqMismoTurno = await req('/api/calendario/bloquear', {
      method: 'POST',
      headers: authHdr(),
      body: JSON.stringify({ fecha: '2026-12-28', turno_id: 2, motivo: 'Limpieza' })
    });
    assert.equal(bloqMismoTurno.status, 409);
    assert.match(bloqMismoTurno.json.message, /reserva previa/i);

    const bloqDiaCompleto = await req('/api/calendario/bloquear', {
      method: 'POST',
      headers: authHdr(),
      body: JSON.stringify({ fecha: '2026-12-28', turno_id: null, motivo: 'Fumigación total' })
    });
    assert.equal(bloqDiaCompleto.status, 409);

    const bloqJornadaCompleta = await req('/api/calendario/bloquear', {
      method: 'POST',
      headers: authHdr(),
      body: JSON.stringify({ fecha: '2026-12-28', turno_id: 4, motivo: 'Evento privado dueño' })
    });
    assert.equal(bloqJornadaCompleta.status, 409);

    const bloqTurnoLibre = await req('/api/calendario/bloquear', {
      method: 'POST',
      headers: authHdr(),
      body: JSON.stringify({ fecha: '2026-12-28', turno_id: 1, motivo: 'Corte de césped matutino' })
    });
    assert.equal(bloqTurnoLibre.status, 201);
    bloqueoTestId = bloqTurnoLibre.json.data.id;
  });

  it('TC-13: Bloqueo usa estado BLOQUEADO sin montos, permite Modificar (PUT) y liberar permite reservar', async () => {
    // Verifica estado BLOQUEADO sin montos financieros y motivo por defecto cuando se omite
    const cajaAntes = await req('/api/caja', { headers: authHdr() });
    const ingresosAntes = cajaAntes.json.data.resumen.total_ingresos;

    const bloqSinMotivo = await req('/api/calendario/bloquear', {
      method: 'POST',
      headers: authHdr(),
      body: JSON.stringify({ fecha: '2027-01-10', turno_id: 1 })
    });
    assert.equal(bloqSinMotivo.status, 201);
    assert.equal(bloqSinMotivo.json.data.estado, 'BLOQUEADO');
    assert.equal(bloqSinMotivo.json.data.motivo, 'Bloqueo administrativo');
    assert.equal(bloqSinMotivo.json.data.total_general, undefined);
    assert.equal(bloqSinMotivo.json.data.monto_sena, undefined);

    // Caja NO cambia con bloqueos administrativos
    const cajaDespues = await req('/api/caja', { headers: authHdr() });
    assert.equal(cajaDespues.json.data.resumen.total_ingresos, ingresosAntes);

    // Modificar bloqueo (fecha/turno/motivo) vía PUT
    const editOk = await req(`/api/calendario/bloquear/${bloqSinMotivo.json.data.id}`, {
      method: 'PUT',
      headers: authHdr(),
      body: JSON.stringify({ fecha: '2027-01-11', turno_id: null, motivo: 'Uso familiar' })
    });
    assert.equal(editOk.status, 200);
    assert.equal(editOk.json.data.estado, 'BLOQUEADO');
    assert.equal(editOk.json.data.motivo, 'Uso familiar');
    assert.equal(editOk.json.data.turno_id, null);

    // No permite mover bloqueo a fecha/turno ya reservado
    const editConflicto = await req(`/api/calendario/bloquear/${bloqSinMotivo.json.data.id}`, {
      method: 'PUT',
      headers: authHdr(),
      body: JSON.stringify({ fecha: '2026-12-28', turno_id: 2, motivo: 'Conflicto' })
    });
    assert.equal(editConflicto.status, 409);

    // Limpiar el bloqueo de prueba 2027-01-11
    const delExtra = await req(`/api/calendario/bloquear/${bloqSinMotivo.json.data.id}`, {
      method: 'DELETE',
      headers: authHdr()
    });
    assert.equal(delExtra.status, 200);

    const dupBloq = await req('/api/calendario/bloquear', {
      method: 'POST',
      headers: authHdr(),
      body: JSON.stringify({ fecha: '2026-12-28', turno_id: 1, motivo: 'Duplicado' })
    });
    assert.equal(dupBloq.status, 409);

    const reservaEnBloqueado = await req('/api/reservas', {
      method: 'POST',
      body: JSON.stringify({
        cliente_nombre: 'Pedro López',
        cliente_dni: '33444555',
        cliente_email: 'pedro@test.com',
        cliente_telefono: '3815552233',
        fecha_evento: '2026-12-28',
        turno_id: 1,
        tipo_evento: 'Almuerzo',
        cantidad_personas: 25
      })
    });
    assert.equal(reservaEnBloqueado.status, 409);

    const del = await req(`/api/calendario/bloquear/${bloqueoTestId}`, {
      method: 'DELETE',
      headers: authHdr()
    });
    assert.equal(del.status, 200);

    const reservaTrasLiberar = await req('/api/reservas', {
      method: 'POST',
      body: JSON.stringify({
        cliente_nombre: 'Pedro López',
        cliente_dni: '33444555',
        cliente_email: 'pedro@test.com',
        cliente_telefono: '3815552233',
        fecha_evento: '2026-12-28',
        turno_id: 1,
        tipo_evento: 'Almuerzo',
        cantidad_personas: 25
      })
    });
    assert.equal(reservaTrasLiberar.status, 201);
  });

  // MÓDULO 5: PAGOS, ESTADOS, CAJA Y REPORTES
  it('TC-14: Registro de seña actualiza reserva a RESERVADO, impacta en Caja y exige motivo al rechazar', async () => {
    const pago = await req(`/api/reservas/${reservaTestId}/pagos`, {
      method: 'POST',
      headers: authHdr(),
      body: JSON.stringify({
        monto: 19350,
        metodo_pago: 'EFECTIVO',
        comprobante_ref: 'TEST-SENA'
      })
    });
    assert.equal(pago.status, 200);
    assert.equal(pago.json.reserva.estado, 'RESERVADO');

    const r2 = await req('/api/reservas', {
      method: 'POST',
      body: JSON.stringify({
        cliente_nombre: 'Laura Díaz',
        cliente_dni: '37222333',
        cliente_email: 'laura@test.com',
        cliente_telefono: '3815554455',
        fecha_evento: '2026-12-29',
        turno_id: 3,
        tipo_evento: 'Cumpleaños',
        cantidad_personas: 50
      })
    });
    assert.equal(r2.status, 201);

    const rechazoSinMotivo = await req(`/api/reservas/${r2.json.data.id}/estado`, {
      method: 'PUT',
      headers: authHdr(),
      body: JSON.stringify({ estado: 'RECHAZADA', motivo_rechazo: '' })
    });
    assert.equal(rechazoSinMotivo.status, 400);

    const rechazoOk = await req(`/api/reservas/${r2.json.data.id}/estado`, {
      method: 'PUT',
      headers: authHdr(),
      body: JSON.stringify({ estado: 'RECHAZADA', motivo_rechazo: 'No abonó la seña en término' })
    });
    assert.equal(rechazoOk.status, 200);
    assert.equal(rechazoOk.json.data.estado, 'RECHAZADA');
  });

  it('TC-15: Caja registra gastos por rotura/reposición, calcula totales y Reportes genera PDF', async () => {
    const egreso = await req('/api/caja', {
      method: 'POST',
      headers: authHdr(),
      body: JSON.stringify({
        tipo: 'EGRESO',
        categoria: 'GASTO_ROTURA',
        descripcion: 'Reemplazo de reflector LED de cancha',
        monto: 12000,
        metodo_pago: 'EFECTIVO'
      })
    });
    assert.equal(egreso.status, 201);
    cajaMovId = egreso.json.data.id;

    const caja = await req('/api/caja', { headers: authHdr() });
    assert.equal(caja.status, 200);
    assert.ok(['postgres', 'json-file'].includes(caja.json.storage));
    assert.ok(caja.json.data.movimientos.some(m => m.id === cajaMovId));
    assert.ok(caja.json.data.resumen.total_ingresos > 0);
    assert.ok(caja.json.data.resumen.total_egresos >= 12000);

    // Verificar persistencia física en JSON y rechazo de ID / monto inválido con 400
    const dbCajaFile = path.join(tempDir, 'memory-db.json');
    const savedCaja = JSON.parse(fs.readFileSync(dbCajaFile, 'utf8'));
    assert.ok(savedCaja.movimientos_caja.some(m => m.id === cajaMovId));

    const movInvalido = await req('/api/caja', {
      method: 'POST',
      headers: authHdr(),
      body: JSON.stringify({ tipo: 'EGRESO', categoria: 'OTRO', descripcion: 'Test inválido', monto: 0 })
    });
    assert.equal(movInvalido.status, 400);

    const delInvalido = await req('/api/caja/abc', { method: 'DELETE', headers: authHdr() });
    assert.equal(delInvalido.status, 400);

    const pdfCaja = await req('/api/caja/pdf', { headers: authHdr() });
    assert.equal(pdfCaja.status, 200);
    assert.ok(pdfCaja.text.startsWith('%PDF'));

    const rep = await req('/api/reservas/reportes?categoria=RECHAZADOS', { headers: authHdr() });
    assert.equal(rep.status, 200);
    assert.ok(rep.json.data.reservas.some(r => r.motivo_rechazo));

    const pdfRep = await req('/api/reservas/reportes/pdf', { headers: authHdr() });
    assert.equal(pdfRep.status, 200);
    assert.ok(pdfRep.text.startsWith('%PDF'));

    const delMov = await req(`/api/caja/${cajaMovId}`, { method: 'DELETE', headers: authHdr() });
    assert.equal(delMov.status, 200);

    const cajaTrasEliminar = await req('/api/caja', { headers: authHdr() });
    assert.equal(cajaTrasEliminar.status, 200);
    assert.ok(!cajaTrasEliminar.json.data.movimientos.some(m => m.id === cajaMovId));
  });

  // MÓDULO 6: CARRUSEL DE FOTOS, MULTER FORMDATA Y PERSISTENCIA
  it('TC-16: Admin sube foto por FormData (Multer), la reserva no la borra y persiste al recargar', async () => {
    const boundary = '----RomaBoundary7d9';
    const bodyMultipart = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="titulo"\r\n\r\nPileta Nocturna Real\r\n`),
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="descripcion"\r\n\r\nFoto cargada vía Multer\r\n`),
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="orden"\r\n\r\n2\r\n`),
      Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="imagen"; filename="pileta.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`),
      Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]),
      Buffer.from(`\r\n--${boundary}--\r\n`)
    ]);

    const nuevaFoto = await req('/api/fotos', {
      method: 'POST',
      omitContentType: true,
      headers: {
        ...authHdr(),
        'content-type': `multipart/form-data; boundary=${boundary}`
      },
      rawBuffer: bodyMultipart
    });
    assert.equal(nuevaFoto.status, 201, JSON.stringify(nuevaFoto.json));
    assert.ok(['cloudinary', 'base64-fallback'].includes(nuevaFoto.json.storage_imagen));
    fotoTestId = nuevaFoto.json.data.id;

    const resLuegoFoto = await req('/api/reservas', {
      method: 'POST',
      body: JSON.stringify({
        cliente_nombre: 'Sofía Martínez',
        cliente_dni: '38999000',
        cliente_email: 'sofia@test.com',
        cliente_telefono: '3815556677',
        fecha_evento: '2026-12-30',
        turno_id: 2,
        tipo_evento: 'Cumpleaños',
        cantidad_personas: 35
      })
    });
    assert.equal(resLuegoFoto.status, 201);

    const fotosPublicas = await req('/api/fotos');
    assert.equal(fotosPublicas.status, 200);
    assert.ok(fotosPublicas.json.data.some(f => f.id === fotoTestId && f.titulo === 'Pileta Nocturna Real'));

    const ocultar = await req(`/api/fotos/${fotoTestId}`, {
      method: 'PUT',
      headers: authHdr(),
      body: JSON.stringify({ activo: false })
    });
    assert.equal(ocultar.status, 200);

    const publicasTrasOcultar = await req('/api/fotos');
    assert.ok(!publicasTrasOcultar.json.data.some(f => f.id === fotoTestId));

    const adminTrasOcultar = await req('/api/fotos?todos=true');
    assert.ok(adminTrasOcultar.json.data.some(f => f.id === fotoTestId));

    const dbFile = path.join(tempDir, 'memory-db.json');
    assert.equal(fs.existsSync(dbFile), true);
    const saved = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
    assert.ok(saved.fotos_carrusel.some(f => f.id === fotoTestId));

    const delFotoInvalida = await req('/api/fotos/abc', { method: 'DELETE', headers: authHdr() });
    assert.equal(delFotoInvalida.status, 400);

    const delFoto = await req(`/api/fotos/${fotoTestId}`, { method: 'DELETE', headers: authHdr() });
    assert.equal(delFoto.status, 200);
  });

  // MÓDULO 7: BACKUP Y RESTAURACIÓN
  it('TC-17: Backup lista tablas, exporta .json/.sql y restaura correctamente', async () => {
    const tablas = await req('/api/backup/tablas', { headers: authHdr() });
    assert.equal(tablas.status, 200);
    assert.ok(tablas.json.tablas.some(t => t.tabla === 'reservas'));

    const sqlDump = await req('/api/backup/exportar?formato=sql&tabla=TODAS', { headers: authHdr() });
    assert.equal(sqlDump.status, 200);
    assert.match(sqlDump.text, /INSERT INTO/i);

    const jsonDump = await req('/api/backup/exportar?formato=json&tabla=TODAS', { headers: authHdr() });
    assert.equal(jsonDump.status, 200);
    assert.ok(jsonDump.json.tablas.reservas.length > 0);

    const restaurar = await req('/api/backup/restaurar', {
      method: 'POST',
      headers: authHdr(),
      body: JSON.stringify({ tablas: { bloqueos_calendario: jsonDump.json.tablas.bloqueos_calendario } })
    });
    assert.equal(restaurar.status, 200);
  });

  // MÓDULO 8: RUTAS FRONTEND, SEGURIDAD DE /admin Y LIMPIEZA DE INTERFAZ PÚBLICA
  it('TC-18: Frontend separa / y /admin sin botones Admin públicos, sin input URL ni botón CSV', () => {
    const navbar = fs.readFileSync(path.resolve(__dirname, '../../frontend/src/components/Navbar.jsx'), 'utf8');
    const appJsx = fs.readFileSync(path.resolve(__dirname, '../../frontend/src/App.jsx'), 'utf8');
    const adminJsx = fs.readFileSync(path.resolve(__dirname, '../../frontend/src/components/AdminModal.jsx'), 'utf8');
    const repJsx = fs.readFileSync(path.resolve(__dirname, '../../frontend/src/components/admin/AdminReportesTab.jsx'), 'utf8');

    assert.equal(/Acceso Admin/i.test(navbar), false);
    assert.equal(/Panel Admin/i.test(appJsx), false);
    assert.match(appJsx, /path="\/admin"/);
    assert.match(appJsx, /path="\/"/);
    assert.match(adminJsx, /api\.verifySession/);
    assert.match(adminJsx, /Volver al sitio público/);
    assert.equal(adminJsx.includes("useState('Admin2026!')"), false);
    assert.equal(/pegar URL de la imagen/i.test(adminJsx), false);
    assert.equal(/FileSpreadsheet|descargarCsvEstadisticas/i.test(repJsx), false);
  });

  // MÓDULO 9: ESTADÍSTICAS ANUALES Y KPIs
  it('TC-19: Estadísticas anuales agrupan 12 meses, discriminan cobrado/proyectado y excluyen bloqueos', async () => {
    const statsAntes = await req('/api/reservas/estadisticas?anio=2026', { headers: authHdr() });
    assert.equal(statsAntes.status, 200);
    assert.equal(statsAntes.json.data.mensual.length, 12);

    // Crear un bloqueo administrativo en 2026 y comprobar que NO altera cantidad_reservas ni facturación
    const bloq = await req('/api/calendario/bloquear', {
      method: 'POST',
      headers: authHdr(),
      body: JSON.stringify({ fecha: '2026-12-31', turno_id: 1, motivo: 'Mantenimiento fin de año' })
    });
    assert.equal(bloq.status, 201);

    const statsDespues = await req('/api/reservas/estadisticas?anio=2026', { headers: authHdr() });
    assert.equal(statsDespues.status, 200);
    assert.equal(statsDespues.json.data.kpis.cantidad_reservas, statsAntes.json.data.kpis.cantidad_reservas);
    assert.equal(statsDespues.json.data.kpis.facturacion_total, statsAntes.json.data.kpis.facturacion_total);
    assert.equal(
      statsDespues.json.data.kpis.ingresos_cobrados + statsDespues.json.data.kpis.ingresos_proyectados,
      statsDespues.json.data.kpis.facturacion_total
    );
    assert.ok(statsDespues.json.data.kpis.mes_record);
    assert.ok(statsDespues.json.data.kpis.ticket_promedio > 0);
    assert.ok(statsDespues.json.data.por_turno.length >= 4);
    assert.ok(statsDespues.json.data.impacto_adicionales.ingresos_base > 0);

    // Año vacío sin reservas retorna 0 limpio sin errores
    const statsVacio = await req('/api/reservas/estadisticas?anio=2029', { headers: authHdr() });
    assert.equal(statsVacio.status, 200);
    assert.equal(statsVacio.json.data.kpis.facturacion_total, 0);
    assert.equal(statsVacio.json.data.kpis.cantidad_reservas, 0);
    assert.equal(statsVacio.json.data.kpis.mes_record, null);

    // Exportación CSV eliminada -> ruta ya no existe (404)
    const csvEliminado = await req('/api/reservas/estadisticas/csv?anio=2026', { headers: authHdr() });
    assert.equal(csvEliminado.status, 404);
  });
});
