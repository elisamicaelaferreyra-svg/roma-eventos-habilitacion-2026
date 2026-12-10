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

/**
 * Genera el PDF de Reporte y Seguimiento de Eventos (Realizados, En Curso, Pendientes y Rechazados)
 */
function generarPdfReporteReservas(reporteData, res) {
  const { resumen, reservas, filtros } = reporteData;
  const doc = new PDFDocument({ margin: 40, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=Reporte_Eventos_RomaEventos_${new Date().toISOString().slice(0, 10)}.pdf`);
  doc.pipe(res);

  // Encabezado
  doc.rect(40, 40, 515, 60).fill('#1F4E79');
  doc.fillColor('#FFFFFF').fontSize(16).font('Helvetica-Bold').text('RomaEventos - REPORTE Y SEGUIMIENTO DE EVENTOS', 55, 52);
  doc.fontSize(9).font('Helvetica').text(`Generado el: ${new Date().toLocaleDateString('es-AR')}  |  Filtro: ${filtros?.categoria || 'TODOS'}  ${filtros?.desde ? `| Desde: ${filtros.desde}` : ''}  ${filtros?.hasta ? `Hasta: ${filtros.hasta}` : ''}`, 55, 76);

  // Tarjetas de Resumen
  const cards = [
    { label: 'Total', val: resumen.total, color: '#1F4E79' },
    { label: 'En Curso / Ocup.', val: resumen.en_curso, color: '#2E75B6' },
    { label: 'Pendientes', val: resumen.pendientes, color: '#D97706' },
    { label: 'Realizados', val: resumen.realizados, color: '#15803D' },
    { label: 'Rechazados', val: resumen.rechazados, color: '#B91C1C' }
  ];

  let cardX = 40;
  cards.forEach((c) => {
    doc.rect(cardX, 112, 97, 42).fill('#F2F4F8');
    doc.fillColor('#595959').fontSize(7.5).font('Helvetica-Bold').text(c.label.toUpperCase(), cardX + 6, 118, { width: 85, align: 'center' });
    doc.fillColor(c.color).fontSize(14).font('Helvetica-Bold').text(String(c.val || 0), cardX + 6, 132, { width: 85, align: 'center' });
    cardX += 104;
  });

  // Cabecera de tabla
  let y = 170;
  doc.rect(40, y, 515, 20).fill('#1F4E79');
  doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
  doc.text('Código', 45, y + 6);
  doc.text('Cliente / Evento', 115, y + 6);
  doc.text('Fecha / Turno', 235, y + 6);
  doc.text('Estado', 315, y + 6);
  doc.text('Total', 385, y + 6);
  doc.text('Motivo Rechazo / Obs.', 440, y + 6);

  y += 24;
  doc.fontSize(7.5).font('Helvetica');

  if (!reservas || reservas.length === 0) {
    doc.fillColor('#595959').text('No hay eventos registrados para los filtros seleccionados.', 45, y);
  } else {
    reservas.forEach((r, idx) => {
      if (y > 750) {
        doc.addPage();
        y = 50;
      }
      if (idx % 2 === 1) {
        doc.rect(40, y - 3, 515, 24).fill('#F8FAFC');
      }
      doc.fillColor('#1F4E79').font('Helvetica-Bold').text(r.codigo_reserva || '-', 45, y, { width: 65 });
      doc.fillColor('#262626').font('Helvetica').text(`${r.cliente_nombre || '-'}\n${r.tipo_evento || ''}`, 115, y, { width: 115 });
      doc.text(`${String(r.fecha_evento || '').slice(0, 10)}\n${r.turno_nombre || ''}`, 235, y, { width: 75 });
      doc.font('Helvetica-Bold').text(r.estado || '-', 315, y, { width: 65 });
      doc.font('Helvetica').text(`$${Number(r.total_general || 0).toLocaleString('es-AR')}`, 385, y, { width: 52 });
      const motivoTxt = r.motivo_rechazo ? `RECHAZO: ${r.motivo_rechazo}` : (r.observaciones || '-');
      doc.fillColor(r.motivo_rechazo ? '#B91C1C' : '#595959').text(motivoTxt.slice(0, 75), 440, y, { width: 112 });
      y += 26;
    });
  }

  doc.end();
}

/**
 * Genera el PDF de Administración de Caja (Ingresos, Egresos por Roturas/Reposición y Saldo Neto)
 */
function generarPdfCaja(cajaData, res) {
  const { resumen, movimientos, filtros } = cajaData;
  const doc = new PDFDocument({ margin: 40, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=Caja_RomaEventos_${new Date().toISOString().slice(0, 10)}.pdf`);
  doc.pipe(res);

  // Encabezado
  doc.rect(40, 40, 515, 60).fill('#1F4E79');
  doc.fillColor('#FFFFFF').fontSize(16).font('Helvetica-Bold').text('RomaEventos - RESUMEN Y CIERRE DE CAJA', 55, 52);
  doc.fontSize(9).font('Helvetica').text(`Fecha de emisión: ${new Date().toLocaleDateString('es-AR')}  |  Tipo: ${filtros?.tipo || 'TODOS'}  ${filtros?.desde ? `| Desde: ${filtros.desde}` : ''}  ${filtros?.hasta ? `Hasta: ${filtros.hasta}` : ''}`, 55, 76);

  // Tarjetas Totales
  const boxes = [
    { label: 'Total Cobrado (Ingresos)', val: `$${Number(resumen.total_ingresos || 0).toLocaleString('es-AR')}`, color: '#15803D', bg: '#ECFDF5' },
    { label: 'Total Gastos (Roturas / Rep.)', val: `$${Number(resumen.total_egresos || 0).toLocaleString('es-AR')}`, color: '#B91C1C', bg: '#FEF2F2' },
    { label: 'Saldo Neto en Caja', val: `$${Number(resumen.saldo_neto || 0).toLocaleString('es-AR')}`, color: '#1F4E79', bg: '#EFF6FF' }
  ];

  let bx = 40;
  boxes.forEach((b) => {
    doc.rect(bx, 112, 165, 46).fill(b.bg);
    doc.fillColor('#475569').fontSize(8).font('Helvetica-Bold').text(b.label, bx + 8, 119, { width: 149 });
    doc.fillColor(b.color).fontSize(13).font('Helvetica-Bold').text(b.val, bx + 8, 134, { width: 149 });
    bx += 175;
  });

  // Cabecera de tabla
  let y = 175;
  doc.rect(40, y, 515, 20).fill('#1F4E79');
  doc.fillColor('#FFFFFF').fontSize(8).font('Helvetica-Bold');
  doc.text('Fecha', 45, y + 6);
  doc.text('Tipo', 105, y + 6);
  doc.text('Categoría', 155, y + 6);
  doc.text('Descripción / Concepto', 250, y + 6);
  doc.text('Método', 430, y + 6);
  doc.text('Monto', 490, y + 6);

  y += 24;
  doc.fontSize(7.5).font('Helvetica');

  if (!movimientos || movimientos.length === 0) {
    doc.fillColor('#595959').text('No hay movimientos de caja en el período seleccionado.', 45, y);
  } else {
    movimientos.forEach((m, idx) => {
      if (y > 750) {
        doc.addPage();
        y = 50;
      }
      if (idx % 2 === 1) {
        doc.rect(40, y - 3, 515, 20).fill('#F8FAFC');
      }
      const esIngreso = m.tipo === 'INGRESO';
      doc.fillColor('#262626').font('Helvetica').text(String(m.fecha_movimiento || '').slice(0, 10), 45, y);
      doc.fillColor(esIngreso ? '#15803D' : '#B91C1C').font('Helvetica-Bold').text(m.tipo, 105, y);
      doc.fillColor('#262626').font('Helvetica').text(m.categoria || '-', 155, y, { width: 90 });
      doc.text(String(m.descripcion || '-').slice(0, 65), 250, y, { width: 175 });
      doc.text(m.metodo_pago || 'EFECTIVO', 430, y, { width: 55 });
      doc.fillColor(esIngreso ? '#15803D' : '#B91C1C').font('Helvetica-Bold')
        .text(`${esIngreso ? '+' : '-'}$${Number(m.monto || 0).toLocaleString('es-AR')}`, 488, y, { width: 65 });
      y += 22;
    });
  }

  doc.end();
}

/**
 * Genera el PDF de Resumen Anual de Estadísticas y Facturación
 */
function generarPdfEstadisticasAnuales(statsData, res) {
  const { anio, kpis, mensual, por_turno, impacto_adicionales } = statsData;
  const doc = new PDFDocument({ margin: 40, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename=Resumen_Anual_RomaEventos_${anio}.pdf`);
  doc.pipe(res);

  // Encabezado
  doc.rect(40, 40, 515, 62).fill('#173B5E');
  doc.fillColor('#FFFFFF').fontSize(15).font('Helvetica-Bold').text(`RomaEventos - RESUMEN ANUAL DE ESTADÍSTICAS (${anio})`, 55, 52);
  doc.fontSize(8.5).font('Helvetica').text(`Generado el ${new Date().toLocaleDateString('es-AR')}  |  Excluye fechas con estado Bloqueado, Canceladas y Rechazadas`, 55, 76);

  // 4 Tarjetas KPI
  const cards = [
    { label: 'Facturación Total', val: `$${Number(kpis.facturacion_total || 0).toLocaleString('es-AR')}`, sub: `Cobrado: $${Number(kpis.ingresos_cobrados || 0).toLocaleString('es-AR')}`, color: '#173B5E', bg: '#EFF6FF' },
    { label: 'Cant. Reservas', val: String(kpis.cantidad_reservas || 0), sub: `Saldo a cobrar: $${Number(kpis.ingresos_proyectados || 0).toLocaleString('es-AR')}`, color: '#0369A1', bg: '#F0F9FF' },
    { label: 'Mes Récord', val: kpis.mes_record?.nombre || 'Sin datos', sub: `$${Number(kpis.mes_record?.facturacion || 0).toLocaleString('es-AR')}`, color: '#15803D', bg: '#ECFDF5' },
    { label: 'Ticket Promedio', val: `$${Number(kpis.ticket_promedio || 0).toLocaleString('es-AR')}`, sub: `Adicionales: $${Number(kpis.ingresos_adicionales || 0).toLocaleString('es-AR')}`, color: '#B45309', bg: '#FFFBEB' }
  ];

  let cx = 40;
  cards.forEach((c) => {
    doc.rect(cx, 114, 123, 52).fill(c.bg);
    doc.fillColor('#475569').fontSize(7.5).font('Helvetica-Bold').text(c.label.toUpperCase(), cx + 6, 120, { width: 111 });
    doc.fillColor(c.color).fontSize(11).font('Helvetica-Bold').text(c.val, cx + 6, 133, { width: 111 });
    doc.fillColor('#64748B').fontSize(7).font('Helvetica').text(c.sub, cx + 6, 150, { width: 111 });
    cx += 130;
  });

  // Tabla Mensual Consolidada
  let y = 182;
  doc.fillColor('#173B5E').fontSize(10).font('Helvetica-Bold').text(`DETALLE MENSUAL CONSOLIDADO — AÑO ${anio}`, 40, y);
  y += 14;

  doc.rect(40, y, 515, 20).fill('#173B5E');
  doc.fillColor('#FFFFFF').fontSize(7.5).font('Helvetica-Bold');
  doc.text('Mes', 46, y + 6);
  doc.text('Reservas', 120, y + 6);
  doc.text('Ing. Base', 180, y + 6);
  doc.text('Ing. Adic.', 255, y + 6);
  doc.text('Cobrado', 330, y + 6);
  doc.text('Proyectado', 405, y + 6);
  doc.text('Total Fact.', 480, y + 6);

  y += 22;
  doc.fontSize(8).font('Helvetica');

  (mensual || []).forEach((m, idx) => {
    const esRecord = kpis.mes_record && kpis.mes_record.mes === m.mes && m.facturacion_total > 0;
    if (esRecord) {
      doc.rect(40, y - 3, 515, 19).fill('#ECFDF5');
    } else if (idx % 2 === 1) {
      doc.rect(40, y - 3, 515, 19).fill('#F8FAFC');
    }
    doc.fillColor(esRecord ? '#15803D' : '#1E293B').font(esRecord ? 'Helvetica-Bold' : 'Helvetica').text(m.nombre, 46, y);
    doc.fillColor('#1E293B').font('Helvetica').text(String(m.cantidad_reservas), 125, y);
    doc.text(`$${Number(m.ingresos_base || 0).toLocaleString('es-AR')}`, 180, y);
    doc.text(`$${Number(m.ingresos_adicionales || 0).toLocaleString('es-AR')}`, 255, y);
    doc.fillColor('#15803D').text(`$${Number(m.ingresos_cobrados || 0).toLocaleString('es-AR')}`, 330, y);
    doc.fillColor('#B45309').text(`$${Number(m.ingresos_proyectados || 0).toLocaleString('es-AR')}`, 405, y);
    doc.fillColor('#173B5E').font('Helvetica-Bold').text(`$${Number(m.facturacion_total || 0).toLocaleString('es-AR')}`, 480, y);
    y += 20;
  });

  // Fila Total Anual
  doc.rect(40, y, 515, 22).fill('#E2E8F0');
  doc.fillColor('#0F172A').fontSize(8.5).font('Helvetica-Bold');
  doc.text('TOTAL ANUAL', 46, y + 6);
  doc.text(String(kpis.cantidad_reservas || 0), 125, y + 6);
  doc.text(`$${Number(kpis.ingresos_base || 0).toLocaleString('es-AR')}`, 180, y + 6);
  doc.text(`$${Number(kpis.ingresos_adicionales || 0).toLocaleString('es-AR')}`, 255, y + 6);
  doc.text(`$${Number(kpis.ingresos_cobrados || 0).toLocaleString('es-AR')}`, 330, y + 6);
  doc.text(`$${Number(kpis.ingresos_proyectados || 0).toLocaleString('es-AR')}`, 405, y + 6);
  doc.text(`$${Number(kpis.facturacion_total || 0).toLocaleString('es-AR')}`, 480, y + 6);

  y += 34;
  // Resumen por Turnos e Impacto Adicionales
  doc.fillColor('#173B5E').fontSize(9.5).font('Helvetica-Bold').text('DISTRIBUCIÓN POR TURNO E IMPACTO DE ADICIONALES', 40, y);
  y += 14;
  doc.fontSize(8).font('Helvetica').fillColor('#334155');
  (por_turno || []).forEach((t) => {
    doc.text(`• ${t.nombre}: ${t.cantidad} reservas (${t.porcentaje}%) — $${Number(t.facturacion || 0).toLocaleString('es-AR')}`, 46, y);
    y += 13;
  });
  y += 4;
  doc.font('Helvetica-Bold').fillColor('#173B5E').text(
    `Impacto de Adicionales: Base Quincho $${Number(impacto_adicionales?.ingresos_base || 0).toLocaleString('es-AR')}  |  Sillas Extra $${Number(impacto_adicionales?.ingresos_sillas || 0).toLocaleString('es-AR')}  |  Tablones Extra $${Number(impacto_adicionales?.ingresos_tablones || 0).toLocaleString('es-AR')}`,
    46,
    y,
    { width: 505 }
  );

  doc.end();
}

module.exports = {
  generarPdfPresupuesto,
  generarPdfReserva,
  generarPdfReporteReservas,
  generarPdfCaja,
  generarPdfEstadisticasAnuales
};
