const PDFDocument = require('pdfkit');

/**
 * Genera el documento PDF de un Presupuesto/Cotización
 */
function generarPdfPresupuesto(presupuesto, res) {
  const doc = new PDFDocument({ margin: 40, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=Presupuesto_${presupuesto.codigo_presupuesto || 'COT'}.pdf`);
  doc.pipe(res);

  // Encabezado con banner Navy
  doc.rect(40, 40, 515, 65).fill('#1F4E79');
  doc.fillColor('#FFFFFF').fontSize(18).font('Helvetica-Bold').text('RomaEventos - PRESUPUESTO DE ALQUILER', 55, 55);
  doc.fontSize(10).font('Helvetica').text('Pileta, Baños (Mujeres 3 cubículos + ducha / Varones aparte), Asador c/ Bacha, Horno Pizzero, Cancha y Estacionamiento', 55, 78);

  // Información del Presupuesto y Cliente
  doc.moveDown(3);
  doc.fillColor('#262626').fontSize(11).font('Helvetica-Bold').text('DATOS DE LA COTIZACIÓN', 45, 120);
  doc.strokeColor('#D3D3D3').lineWidth(1).moveTo(45, 135).lineTo(550, 135).stroke();

  doc.fontSize(10).font('Helvetica');
  doc.text(`Código: ${presupuesto.codigo_presupuesto || 'COT-2026'}`, 45, 145);
  doc.text(`Cliente: ${presupuesto.cliente_nombre || 'Cliente Particular'}`, 45, 160);
  doc.text(`Email: ${presupuesto.cliente_email || '-'}`, 45, 175);
  doc.text(`Teléfono: ${presupuesto.cliente_telefono || '-'}`, 45, 190);

  doc.text(`Fecha del Evento: ${presupuesto.fecha_evento || '-'}`, 320, 145);
  doc.text(`Turno Seleccionado: ${presupuesto.turno_nombre || 'Turno Base'}`, 320, 160);
  doc.text(`Horario: ${presupuesto.horario || 'Según configuración'}`, 320, 175);
  doc.fillColor('#C00000').font('Helvetica-Bold').text(`Válido hasta: ${presupuesto.valido_hasta || '7 días posteriores'}`, 320, 190);

  // Comodidades Incluidas sin cargo
  doc.moveDown();
  doc.rect(45, 212, 505, 58).fill('#F2F4F8');
  doc.fillColor('#1F4E79').fontSize(9).font('Helvetica-Bold').text('SERVICIOS, INSTALACIONES Y MOBILIARIO BASE INCLUIDOS EN EL ALQUILER:', 55, 219);
  doc.fillColor('#262626').fontSize(8).font('Helvetica').text(
    '✓ Pileta de uso recreativo  |  ✓ Baño de mujeres (3 cubículos ideal familia + 1 ducha) y baño de varones aparte\n' +
    '✓ Sector de asador con bacha + 1 Horno Pizzero  |  ✓ Cancha de fútbol y terreno amplio para estacionamiento\n' +
    '✓ Mobiliario base incluido: 100 Sillas + 5 Tablones (si necesita más cantidad, se abonan como adicionales)',
    55, 233
  );

  // Tabla de Conceptos y Mobiliario
  doc.fillColor('#262626').fontSize(11).font('Helvetica-Bold').text('DESGLOSE DE CONCEPTOS Y MOBILIARIO', 45, 280);
  doc.strokeColor('#D3D3D3').lineWidth(1).moveTo(45, 295).lineTo(550, 295).stroke();

  // Cabecera de la tabla
  doc.rect(45, 305, 505, 20).fill('#1F4E79');
  doc.fillColor('#FFFFFF').fontSize(9).font('Helvetica-Bold');
  doc.text('Concepto / Elemento', 55, 311);
  doc.text('Cant.', 320, 311);
  doc.text('Precio Unit.', 380, 311);
  doc.text('Subtotal', 480, 311);

  let y = 330;
  doc.fillColor('#262626').fontSize(9).font('Helvetica');

  // Renglón Quincho
  doc.text(`Alquiler Base del Quincho (${presupuesto.turno_nombre || 'Turno'})`, 55, y);
  doc.text('1 turno', 320, y);
  doc.text(`$${Number(presupuesto.total_quincho || 0).toLocaleString('es-AR')}`, 380, y);
  doc.text(`$${Number(presupuesto.total_quincho || 0).toLocaleString('es-AR')}`, 480, y);
  y += 20;

  // Renglones de Adicionales
  if (presupuesto.adicionales && Array.isArray(presupuesto.adicionales)) {
    presupuesto.adicionales.forEach((item) => {
      doc.text(item.nombre || item.producto_nombre, 55, y);
      doc.text(String(item.cantidad), 320, y);
      doc.text(`$${Number(item.precio_unitario || item.precio_unitario_historico).toLocaleString('es-AR')}`, 380, y);
      doc.text(`$${Number(item.subtotal).toLocaleString('es-AR')}`, 480, y);
      y += 18;
    });
  }

  // Línea divisoria y Totales
  doc.strokeColor('#D3D3D3').lineWidth(1).moveTo(45, y + 5).lineTo(550, y + 5).stroke();
  y += 15;

  doc.rect(340, y, 210, 55).fill('#F2F4F8');
  doc.fillColor('#262626').fontSize(10).font('Helvetica-Bold');
  doc.text('TOTAL ESTIMADO:', 350, y + 10);
  doc.fillColor('#1F4E79').fontSize(13).text(`$${Number(presupuesto.total_general || 0).toLocaleString('es-AR')}`, 460, y + 8);

  const señaSugerida = Number(presupuesto.total_general || 0) * 0.3;
  doc.fillColor('#262626').fontSize(9).font('Helvetica').text('Seña requerida (30%):', 350, y + 32);
  doc.fillColor('#C00000').font('Helvetica-Bold').text(`$${Math.round(señaSugerida).toLocaleString('es-AR')}`, 465, y + 32);

  // Términos y Condiciones
  y += 75;
  doc.fillColor('#595959').fontSize(8).font('Helvetica');
  doc.text(
    'REGLAMENTO DE USO Y CONDICIONES (RomaEventos):\n' +
    '1. El alquiler base incluye: pileta, baño mujeres (3 cubículos c/ ducha), baño varones aparte, asador c/ bacha, cancha, estacionamiento, 100 sillas, 5 tablones y 1 horno pizzero.\n' +
    '2. Los daños en el predio o en el mobiliario serán a cargo exclusivo del cliente ante roturas o deterioros.\n' +
    '3. Las cancelaciones se aceptan únicamente con al menos 3 días (72 hs) de anticipación.\n' +
    '4. Se solicita un depósito de garantía al ingresar (reembolsable al verificar instalaciones) y cumplimiento estricto de horarios.\n' +
    'Contacto Dueño WhatsApp: +54 9 381 315-6458 (3813156458).',
    45, y, { width: 505, align: 'justify' }
  );

  doc.end();
}

/**
 * Genera el comprobante oficial de Reserva en PDF
 */
function generarPdfReserva(reserva, res) {
  const doc = new PDFDocument({ margin: 40, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=Comprobante_${reserva.codigo_reserva}.pdf`);
  doc.pipe(res);

  // Encabezado
  doc.rect(40, 40, 515, 65).fill('#1F4E79');
  doc.fillColor('#FFFFFF').fontSize(18).font('Helvetica-Bold').text('RomaEventos - COMPROBANTE DE RESERVA', 55, 55);
  doc.fontSize(10).font('Helvetica').text('Gestión Integral de Alquiler de Salón y Quincho para Eventos', 55, 78);

  // Estado de la Reserva (Badge)
  const estadoColor = (reserva.estado === 'CONFIRMADA' || reserva.estado === 'RESERVADO' || reserva.estado === 'OCUPADO') ? '#28A745' : '#FFC107';
  doc.rect(420, 115, 130, 25).fill(estadoColor);
  doc.fillColor('#FFFFFF').fontSize(10).font('Helvetica-Bold').text(reserva.estado, 430, 122, { align: 'center', width: 110 });

  // Datos de la Reserva
  doc.fillColor('#262626').fontSize(11).font('Helvetica-Bold').text('DATOS DE LA RESERVA', 45, 120);
  doc.strokeColor('#D3D3D3').lineWidth(1).moveTo(45, 145).lineTo(550, 145).stroke();

  doc.fontSize(10).font('Helvetica');
  doc.text(`Código de Reserva: ${reserva.codigo_reserva}`, 45, 155);
  doc.text(`Titular: ${reserva.cliente_nombre || 'Cliente'}`, 45, 170);
  doc.text(`Email: ${reserva.cliente_email || '-'}`, 45, 185);
  doc.text(`Teléfono: ${reserva.cliente_telefono || '-'}`, 45, 200);

  doc.text(`Fecha del Evento: ${reserva.fecha_evento}`, 300, 155);
  doc.text(`Turno: ${reserva.turno_nombre || 'Turno seleccionado'}`, 300, 170);
  doc.text(`Tipo de Evento: ${reserva.tipo_evento}`, 300, 185);
  doc.text(`Personas estimadas: ${reserva.cantidad_personas}`, 300, 200);

  // Desglose Financiero
  doc.fillColor('#262626').fontSize(11).font('Helvetica-Bold').text('DETALLE FINANCIERO', 45, 230);
  doc.strokeColor('#D3D3D3').lineWidth(1).moveTo(45, 245).lineTo(550, 245).stroke();

  let y = 255;
  doc.fontSize(9.5).font('Helvetica');
  doc.text(`Alquiler base del quincho:`, 45, y);
  doc.text(`$${Number(reserva.total_quincho || 0).toLocaleString('es-AR')}`, 450, y);
  y += 18;

  doc.text(`Mobiliario y utilería adicional:`, 45, y);
  doc.text(`$${Number(reserva.total_adicionales || 0).toLocaleString('es-AR')}`, 450, y);
  y += 18;

  doc.font('Helvetica-Bold').text(`TOTAL GENERAL:`, 45, y);
  doc.fillColor('#1F4E79').text(`$${Number(reserva.total_general || 0).toLocaleString('es-AR')}`, 450, y);
  y += 22;

  doc.fillColor('#262626').font('Helvetica').text(`Monto Seña Registrado / Abonado:`, 45, y);
  doc.fillColor('#28A745').font('Helvetica-Bold').text(`$${Number(reserva.monto_sena || 0).toLocaleString('es-AR')}`, 450, y);
  y += 18;

  const saldoPendiente = Math.max(0, Number(reserva.total_general || 0) - Number(reserva.monto_sena || 0));
  doc.fillColor('#262626').font('Helvetica').text(`Saldo pendiente a abonar al ingresar:`, 45, y);
  doc.fillColor('#C00000').font('Helvetica-Bold').text(`$${saldoPendiente.toLocaleString('es-AR')}`, 450, y);

  // Datos de Pago de Seña y Reglamento
  y += 30;
  doc.rect(45, y, 505, 92).fill('#F2F4F8');
  doc.fillColor('#1F4E79').fontSize(9.5).font('Helvetica-Bold').text('PAGO DE SEÑA, SERVICIOS INCLUIDOS Y REGLAMENTO (RomaEventos):', 55, y + 8);
  doc.fillColor('#262626').fontSize(7.8).font('Helvetica').text(
    '• Incluye: Pileta, baño mujeres (3 cubículos + ducha), baño varones aparte, asador c/ bacha, horno pizzero, cancha, estacionamiento, 100 sillas y 5 tablones.\n' +
    '• Estado inicial: PENDIENTE hasta abonar la seña (30%) en EFECTIVO al dueño. Luego pasa a OCUPADO/RESERVADO bloqueando la fecha.\n' +
    '• Los daños en el predio o mobiliario serán a cargo del cliente si rompe algo durante el evento.\n' +
    '• Cancelaciones: admitidas únicamente con al menos 3 días (72 hs) de anticipación.\n' +
    '• Se solicita un depósito de garantía reembolsable al check-in y estricto respeto de horarios de entrada/salida.\n' +
    '• Contacto con el Dueño por WhatsApp: +54 9 381 315-6458 (3813156458).',
    55, y + 22
  );

  doc.end();
}

module.exports = {
  generarPdfPresupuesto,
  generarPdfReserva
};
