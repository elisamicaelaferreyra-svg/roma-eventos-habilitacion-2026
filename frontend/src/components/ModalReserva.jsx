import React, { useState } from 'react';
import { X, CheckCircle2, Download, AlertCircle, Calendar, Clock, DollarSign, ShieldAlert, MessageCircle, FileText, Check } from 'lucide-react';
import { api } from '../services/api';
import { jsPDF } from 'jspdf';

const NUMERO_DUENO_WHATSAPP = '5493813156458';
const NUMERO_DUENO_MOSTRAR = '381-315-6458';

export default function ModalReserva({ datosCotizacion, onClose, onReservaConfirmada }) {
  const [nombre, setNombre] = useState(datosCotizacion?.cliente_nombre || '');
  const [email, setEmail] = useState(datosCotizacion?.cliente_email || '');
  const [telefono, setTelefono] = useState(datosCotizacion?.cliente_telefono || '');
  const [dni, setDni] = useState('');
  const [tipoEvento, setTipoEvento] = useState('Cumpleaños');
  const [cantidadPersonas, setCantidadPersonas] = useState(30);
  const [observaciones, setObservaciones] = useState('');
  const [aceptaReglamento, setAceptaReglamento] = useState(false);
  
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [reservaExitosa, setReservaExitosa] = useState(null);
  const [whatsappUrlGenerado, setWhatsappUrlGenerado] = useState('');
  const [docDescargado, setDocDescargado] = useState(false);

  // Validadores estrictos de campos del formulario
  const validarFormulario = () => {
    const errores = {};
    const nombreLimpio = nombre.trim();
    const dniLimpio = dni.trim();
    const emailLimpio = email.trim();
    const telLimpio = telefono.trim();
    const telDigitos = telLimpio.replace(/\D/g, '');
    const cantNum = parseInt(cantidadPersonas, 10);

    if (!nombreLimpio || nombreLimpio.length < 3 || !/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s'.-]+$/.test(nombreLimpio)) {
      errores.nombre = 'Ingresá un nombre y apellido válido (solo letras, mínimo 3 caracteres).';
    }

    if (!/^\d{7,8}$/.test(dniLimpio) || /^(\d)\1+$/.test(dniLimpio)) {
      errores.dni = 'Ingresá un DNI válido de 7 u 8 dígitos numéricos (sin letras ni puntos).';
    }

    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(emailLimpio)) {
      errores.email = 'Ingresá un correo electrónico válido (ej. nombre@correo.com).';
    }

    if (/[a-zA-Z]/.test(telLimpio) || telDigitos.length < 10 || telDigitos.length > 13 || /^(\d)\1+$/.test(telDigitos)) {
      errores.telefono = 'Ingresá un teléfono/WhatsApp válido sin letras (entre 10 y 13 dígitos, ej. 3815551234).';
    }

    if (isNaN(cantNum) || cantNum < 1 || cantNum > 200) {
      errores.cantidadPersonas = 'La cantidad de personas debe estar entre 1 y 200.';
    }

    setFieldErrors(errores);
    return errores;
  };

  // Función para generar y descargar el documento PDF completo de la reserva
  const descargarDocumentoPdfReserva = (reservaData) => {
    try {
      const doc = new jsPDF({ format: 'a4', unit: 'mm' });
      const codigo = reservaData.codigo_reserva || 'RES-2026';
      
      // 1. Encabezado elegante Navy
      doc.setFillColor(31, 78, 121); // #1F4E79
      doc.rect(10, 10, 190, 24, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.text('RomaEventos • INFORMACIÓN OFICIAL DE RESERVA', 15, 20);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.text('Pileta | Baño mujeres (3 cubículos + ducha) y varones aparte | Asador c/ bacha | Horno pizzero | Cancha y estacionamiento', 15, 27);

      // 2. Barra de Código y Estado
      doc.setFillColor(242, 244, 248);
      doc.rect(10, 37, 190, 14, 'F');
      doc.setDrawColor(211, 211, 211);
      doc.rect(10, 37, 190, 14, 'S');

      doc.setTextColor(31, 78, 121);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.text(`CÓDIGO DE RESERVA: ${codigo}`, 15, 45.5);

      doc.setFillColor(254, 243, 199); // Amber-100
      doc.roundedRect(125, 40, 70, 8, 2, 2, 'F');
      doc.setTextColor(146, 64, 14); // Amber-800
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text('ESTADO: PENDIENTE DE SEÑA', 130, 45.5);

      // 3. Dos Columnas: Datos del Cliente y Datos del Evento
      let y = 57;
      // Columna Izquierda: Cliente
      doc.setTextColor(31, 78, 121);
      doc.setFontSize(10);
      doc.setFont('helvetica', 'bold');
      doc.text('DATOS DEL CLIENTE', 15, y);
      doc.setDrawColor(31, 78, 121);
      doc.setLineWidth(0.4);
      doc.line(15, y + 2, 95, y + 2);

      doc.setTextColor(50, 50, 50);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`Titular: ${nombre}`, 15, y + 8);
      doc.text(`DNI: ${dni || 'No especificado'}`, 15, y + 14);
      doc.text(`Teléfono: ${telefono}`, 15, y + 20);
      doc.text(`Email: ${email}`, 15, y + 26);

      // Columna Derecha: Evento
      doc.setTextColor(31, 78, 121);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('DETALLES DEL EVENTO', 110, y);
      doc.line(110, y + 2, 190, y + 2);

      doc.setTextColor(50, 50, 50);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.text(`Fecha del Evento: ${datosCotizacion.fecha_evento}`, 110, y + 8);
      doc.text(`Turno: ${datosCotizacion.turno.nombre}`, 110, y + 14);
      doc.text(`Horario: ${datosCotizacion.turno.hora_inicio?.slice(0, 5)} a ${datosCotizacion.turno.hora_fin?.slice(0, 5)} hs`, 110, y + 20);
      doc.text(`Tipo de Evento: ${tipoEvento} (${cantidadPersonas} pers.)`, 110, y + 26);

      // 4. Recuadro de Comodidades Incluidas
      y = 90;
      doc.setFillColor(240, 249, 255); // Sky-50
      doc.roundedRect(10, y, 190, 13, 2, 2, 'F');
      doc.setTextColor(3, 105, 161);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('INSTALACIONES Y MOBILIARIO BASE INCLUIDO EN EL ALQUILER:', 14, y + 5);
      doc.setTextColor(50, 50, 50);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.text('Pileta • Baños (Mujeres 3 cub.+ducha / Varones aparte) • Asador c/ bacha + Horno pizzero • Cancha, Estacionamiento, 100 Sillas y 5 Tablones', 14, y + 10);

      // 5. Tabla de Mobiliario y Utilería Solicitada
      y = 109;
      doc.setTextColor(31, 78, 121);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('DESGLOSE DE SERVICIOS Y MOBILIARIO CONTRATADO', 10, y);

      // Cabecera de la tabla
      y = 112;
      doc.setFillColor(31, 78, 121);
      doc.rect(10, y, 190, 7, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text('Concepto / Ítem', 14, y + 5);
      doc.text('Cantidad', 120, y + 5);
      doc.text('Precio Unit.', 145, y + 5);
      doc.text('Subtotal', 175, y + 5);

      y += 7;
      doc.setTextColor(50, 50, 50);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);

      // Renglón Quincho
      doc.setFillColor(250, 250, 250);
      doc.rect(10, y, 190, 6, 'F');
      doc.text(`Alquiler Base del Quincho (${datosCotizacion.turno.nombre})`, 14, y + 4.5);
      doc.text('1 turno', 120, y + 4.5);
      doc.text(`$${datosCotizacion.total_quincho.toLocaleString('es-AR')}`, 145, y + 4.5);
      doc.text(`$${datosCotizacion.total_quincho.toLocaleString('es-AR')}`, 175, y + 4.5);
      y += 6;

      // Renglones de Adicionales
      if (datosCotizacion.adicionales && datosCotizacion.adicionales.length > 0) {
        datosCotizacion.adicionales.forEach((item, idx) => {
          if (idx % 2 === 1) {
            doc.setFillColor(248, 250, 252);
            doc.rect(10, y, 190, 6, 'F');
          }
          doc.text(item.nombre, 14, y + 4.5);
          doc.text(String(item.cantidad), 120, y + 4.5);
          doc.text(`$${Number(item.precio_unitario).toLocaleString('es-AR')}`, 145, y + 4.5);
          doc.text(`$${Number(item.subtotal).toLocaleString('es-AR')}`, 175, y + 4.5);
          y += 6;
        });
      }

      // 6. Resumen Financiero
      y += 3;
      doc.setFillColor(245, 247, 250);
      doc.roundedRect(100, y, 100, 26, 2, 2, 'F');
      doc.setDrawColor(200, 200, 200);
      doc.roundedRect(100, y, 100, 26, 2, 2, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 30, 30);
      doc.text('TOTAL GENERAL:', 105, y + 7);
      doc.setTextColor(31, 78, 121);
      doc.setFontSize(11);
      doc.text(`$${datosCotizacion.total_general.toLocaleString('es-AR')}`, 155, y + 7);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(180, 83, 9); // Amber
      doc.text('Seña en Efectivo (30%):', 105, y + 14);
      doc.text(`$${datosCotizacion.monto_sena_sugerido.toLocaleString('es-AR')}`, 155, y + 14);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 100, 100);
      const saldo = Math.max(0, datosCotizacion.total_general - datosCotizacion.monto_sena_sugerido);
      doc.text('Saldo restante al ingresar:', 105, y + 21);
      doc.text(`$${saldo.toLocaleString('es-AR')}`, 155, y + 21);

      y += 31;

      // 7. Reglamento de Uso y Convivencia Aceptado (4 puntos obligatorios)
      doc.setFillColor(254, 243, 199, 0.4); // Light Amber
      doc.roundedRect(10, y, 190, 40, 2, 2, 'F');
      doc.setDrawColor(245, 158, 11);
      doc.setLineWidth(0.3);
      doc.roundedRect(10, y, 190, 40, 2, 2, 'S');

      doc.setTextColor(146, 64, 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('REGLAMENTO DE USO Y CONVIVENCIA ACEPTADO POR EL TITULAR (RomaEventos):', 14, y + 6);

      doc.setTextColor(50, 50, 50);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text('1. DAÑOS Y ROTURAS: Todo daño, rotura o deterioro en el predio o en el mobiliario será a exclusivo costo del cliente.', 14, y + 13);
      doc.text('2. CANCELACIONES: Deben realizarse con un mínimo estricto de 3 días de anticipación (72 hs) para reprogramación.', 14, y + 19);
      doc.text('3. DEPÓSITO DE GARANTÍA: Se solicitará un depósito reembolsable al check-in que se devuelve al constatar instalaciones.', 14, y + 25);
      doc.text('4. CUMPLIMIENTO HORARIO: Es obligatorio cumplir estrictamente los horarios de inicio y fin del turno pactado.', 14, y + 31);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(31, 78, 121);
      doc.text('• Este documento sirve de constancia de pre-reserva hasta coordinar el pago de la seña en efectivo.', 14, y + 36.5);

      // 8. Pie de página de contacto
      y += 44;
      doc.setFillColor(31, 78, 121);
      doc.rect(10, y, 190, 10, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(`WhatsApp Dueño: ${NUMERO_DUENO_MOSTRAR}  |  RomaEventos • Tucumán, Argentina`, 35, y + 6.5);

      // Descargar archivo
      const fileName = `Comprobante_Reserva_${codigo}_RomaEventos.pdf`;
      doc.save(fileName);
      setDocDescargado(true);
    } catch (pdfErr) {
      console.error('Error al generar PDF local:', pdfErr);
    }
  };

  // Generar texto estructurado para WhatsApp al dueño
  const generarTextoWhatsApp = (reservaData) => {
    const adicionalesTexto = datosCotizacion.adicionales && datosCotizacion.adicionales.length > 0
      ? datosCotizacion.adicionales.map(a => `  • ${a.cantidad}x ${a.nombre} ($${(a.subtotal).toLocaleString('es-AR')})`).join('\n')
      : '  • Sin mobiliario adicional';

    return `🎉 *NUEVA SOLICITUD DE RESERVA - RomaEventos* 🎉

📋 *Código de Reserva:* ${reservaData.codigo_reserva}
👤 *Titular:* ${nombre}
🆔 *DNI:* ${dni || 'A completar'}
📞 *Teléfono:* ${telefono}
✉️ *Email:* ${email}

📅 *Fecha del Evento:* ${datosCotizacion.fecha_evento}
⏰ *Turno:* ${datosCotizacion.turno.nombre} (${datosCotizacion.turno.hora_inicio?.slice(0, 5)} a ${datosCotizacion.turno.hora_fin?.slice(0, 5)} hs)
🎈 *Tipo de Evento:* ${tipoEvento} (${cantidadPersonas} personas aprox.)

🛋️ *Mobiliario y Utilería Solicitada:*
${adicionalesTexto}

💰 *Alquiler Base Quincho:* $${datosCotizacion.total_quincho.toLocaleString('es-AR')}
📦 *Total Adicionales:* $${datosCotizacion.total_adicionales.toLocaleString('es-AR')}
💵 *TOTAL GENERAL ESTIMADO:* $${datosCotizacion.total_general.toLocaleString('es-AR')}
⚠️ *SEÑA EN EFECTIVO REQUERIDA (30%):* $${datosCotizacion.monto_sena_sugerido.toLocaleString('es-AR')}

📌 *Estado Inicial:* PENDIENTE
*(El estado pasará a RESERVADO cuando el dueño reciba la seña en efectivo).*

📄 *DOCUMENTO OFICIAL DE INFORMACIÓN DE RESERVA:*
Se ha generado y descargado el Comprobante Oficial en formato PDF con el detalle de la reserva, importes desglosados y el reglamento aceptado para adjuntar en este chat.

📝 *Observaciones:* ${observaciones || 'Ninguna'}

📜 *Reglamento del Predio Aceptado por el Cliente:*
✓ Los daños en el predio o mobiliario serán a exclusivo cargo del cliente.
✓ Cancelaciones con un mínimo de 3 días de anticipación (72 hs).
✓ Se solicita depósito de garantía reembolsable al ingresar.
✓ Cumplimiento estricto y puntual de los horarios de ingreso y salida.`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const errores = validarFormulario();
    if (Object.keys(errores).length > 0) {
      setErrorMsg('Por favor revisá y corregí los campos marcados en rojo antes de enviar la reserva.');
      return;
    }

    if (!aceptaReglamento) {
      setErrorMsg('Debe leer y aceptar el Reglamento de Uso del Predio para continuar con la reserva.');
      return;
    }

    setEnviando(true);
    try {
      const payload = {
        cliente_nombre: nombre.trim(),
        cliente_email: email.trim(),
        cliente_telefono: telefono.trim(),
        cliente_dni: dni.trim(),
        fecha_evento: datosCotizacion.fecha_evento,
        turno_id: datosCotizacion.turno.id,
        tipo_evento: tipoEvento,
        cantidad_personas: parseInt(cantidadPersonas, 10),
        observaciones: observaciones.trim(),
        adicionales: datosCotizacion.adicionales
      };

      const res = await api.crearReserva(payload);
      if (res.success) {
        setReservaExitosa(res.data);
        
        // 1. Descarga automática inmediata del documento PDF oficial de la reserva
        setTimeout(() => {
          descargarDocumentoPdfReserva(res.data);
        }, 200);

        // 2. Crear enlace de WhatsApp para el dueño (3813156458 -> 5493813156458)
        const textoMsg = generarTextoWhatsApp(res.data);
        const urlWa = `https://api.whatsapp.com/send?phone=${NUMERO_DUENO_WHATSAPP}&text=${encodeURIComponent(textoMsg)}`;
        setWhatsappUrlGenerado(urlWa);

        // 3. Abrir WhatsApp en nueva pestaña
        try {
          window.open(urlWa, '_blank');
        } catch (openErr) {
          console.warn('Bloqueador de ventanas emergentes activado.');
        }

        if (onReservaConfirmada) onReservaConfirmada();
      } else {
        setErrorMsg(res.message || 'Error al procesar la reserva.');
      }
    } catch (err) {
      setErrorMsg('No se pudo conectar con el servidor para registrar la reserva.');
    } finally {
      setEnviando(false);
    }
  };

  const handleDescargarComprobanteManual = async () => {
    if (!reservaExitosa) return;
    try {
      await api.descargarPdfReserva(reservaExitosa.id, reservaExitosa.codigo_reserva);
    } catch (err) {
      descargarDocumentoPdfReserva(reservaExitosa);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-100 my-8 relative max-h-[92vh] flex flex-col">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {!reservaExitosa ? (
          <div className="overflow-y-auto pr-1">
            <div className="mb-4">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-600 bg-brand-50 px-2.5 py-0.5 rounded-full">
                RomaEventos • Solicitud de Reserva
              </span>
              <h3 className="text-xl font-extrabold text-slate-900 mt-1">
                Confirmar Solicitud de Reserva
              </h3>
              <p className="text-xs text-slate-500">
                Tu solicitud quedará en estado <strong>PENDIENTE</strong> y se notificará automáticamente por WhatsApp al dueño.
              </p>
            </div>

            {/* Resumen previo */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 mb-5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Fecha del Evento:</span>
                <span className="font-bold text-slate-800">{datosCotizacion.fecha_evento}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Turno:</span>
                <span className="font-bold text-slate-800">
                  {datosCotizacion.turno.nombre} ({datosCotizacion.turno.hora_inicio?.slice(0, 5)} a {datosCotizacion.turno.hora_fin?.slice(0, 5)} hs)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Total General Cotizado:</span>
                <span className="font-extrabold text-brand-600 text-sm">
                  ${datosCotizacion.total_general.toLocaleString('es-AR')}
                </span>
              </div>
              <div className="flex justify-between text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200/60 font-semibold">
                <span>Seña requerida en efectivo (30%):</span>
                <span className="font-bold">${datosCotizacion.monto_sena_sugerido.toLocaleString('es-AR')}</span>
              </div>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Formulario */}
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nombre y Apellido *</label>
                  <input
                    type="text"
                    required
                    value={nombre}
                    onChange={(e) => {
                      const val = e.target.value.replace(/[0-9]/g, '');
                      setNombre(val);
                      if (fieldErrors.nombre) setFieldErrors(prev => ({ ...prev, nombre: '' }));
                    }}
                    placeholder="Ej. Lucas Ferreyra"
                    className={`w-full px-3 py-2 rounded-lg border text-xs focus:ring-2 focus:outline-none ${
                      fieldErrors.nombre ? 'border-rose-500 bg-rose-50/40 focus:ring-rose-500' : 'border-slate-300 focus:ring-brand-500'
                    }`}
                  />
                  {fieldErrors.nombre && <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.nombre}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">DNI * (solo números)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    maxLength={8}
                    value={dni}
                    onChange={(e) => {
                      const soloNumeros = e.target.value.replace(/\D/g, '').slice(0, 8);
                      setDni(soloNumeros);
                      if (fieldErrors.dni) setFieldErrors(prev => ({ ...prev, dni: '' }));
                    }}
                    placeholder="Ej. 38123456"
                    className={`w-full px-3 py-2 rounded-lg border text-xs focus:ring-2 focus:outline-none ${
                      fieldErrors.dni ? 'border-rose-500 bg-rose-50/40 focus:ring-rose-500' : 'border-slate-300 focus:ring-brand-500'
                    }`}
                  />
                  {fieldErrors.dni && <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.dni}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors(prev => ({ ...prev, email: '' }));
                    }}
                    placeholder="correo@ejemplo.com"
                    className={`w-full px-3 py-2 rounded-lg border text-xs focus:ring-2 focus:outline-none ${
                      fieldErrors.email ? 'border-rose-500 bg-rose-50/40 focus:ring-rose-500' : 'border-slate-300 focus:ring-brand-500'
                    }`}
                  />
                  {fieldErrors.email && <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.email}</p>}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Teléfono / WhatsApp * (sin letras)</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    maxLength={18}
                    value={telefono}
                    onChange={(e) => {
                      const limpio = e.target.value.replace(/[^\d+\-\s()]/g, '');
                      setTelefono(limpio);
                      if (fieldErrors.telefono) setFieldErrors(prev => ({ ...prev, telefono: '' }));
                    }}
                    placeholder="Ej. 3815550123"
                    className={`w-full px-3 py-2 rounded-lg border text-xs focus:ring-2 focus:outline-none ${
                      fieldErrors.telefono ? 'border-rose-500 bg-rose-50/40 focus:ring-rose-500' : 'border-slate-300 focus:ring-brand-500'
                    }`}
                  />
                  {fieldErrors.telefono && <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.telefono}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tipo de Evento</label>
                  <select
                    value={tipoEvento}
                    onChange={(e) => setTipoEvento(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none bg-white"
                  >
                    <option value="Cumpleaños">Cumpleaños</option>
                    <option value="Cumpleaños Infantil">Cumpleaños Infantil</option>
                    <option value="Bautismo">Bautismo / Comunión</option>
                    <option value="Reunión Familiar / Asado">Reunión Familiar / Asado</option>
                    <option value="Baile / Peña Social">Baile / Peña Social</option>
                    <option value="Evento Empresarial">Evento Empresarial</option>
                    <option value="Otro">Otro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Cantidad Estimada de Personas</label>
                  <input
                    type="number"
                    min="1"
                    max="200"
                    value={cantidadPersonas}
                    onChange={(e) => {
                      setCantidadPersonas(e.target.value);
                      if (fieldErrors.cantidadPersonas) setFieldErrors(prev => ({ ...prev, cantidadPersonas: '' }));
                    }}
                    className={`w-full px-3 py-2 rounded-lg border text-xs focus:ring-2 focus:outline-none ${
                      fieldErrors.cantidadPersonas ? 'border-rose-500 bg-rose-50/40 focus:ring-rose-500' : 'border-slate-300 focus:ring-brand-500'
                    }`}
                  />
                  {fieldErrors.cantidadPersonas && <p className="text-[11px] text-rose-600 font-semibold mt-1">{fieldErrors.cantidadPersonas}</p>}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Aclaraciones u Observaciones (opcional)</label>
                <textarea
                  rows="2"
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  placeholder="Ej. Necesitamos ingresar unos minutos antes para acomodar..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-brand-500 focus:outline-none"
                />
              </div>

              {/* REGLAMENTO DE USO Y CONDICIONES (REQUERIDO) */}
              <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 text-xs space-y-2.5">
                <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm pb-1 border-b border-amber-200/80">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>Reglamento de Uso y Convivencia • RomaEventos</span>
                </div>

                <ul className="space-y-1.5 text-slate-700 text-[11px] leading-relaxed">
                  <li className="flex items-start gap-1.5">
                    <span className="font-black text-amber-700">•</span>
                    <span><strong>Daños en el predio:</strong> Cualquier rotura, faltante o daño en las instalaciones (pileta, asador, sanitarios, cancha) o en el mobiliario (100 sillas, 5 tablones, horno pizzero o adicionales) será a <strong>exclusivo cargo y costo del cliente contratante</strong>.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="font-black text-amber-700">•</span>
                    <span><strong>Política de Cancelaciones:</strong> Las cancelaciones deberán notificarse con un mínimo de <strong>3 días de anticipación (72 hs)</strong> respecto a la fecha del evento para considerar la reprogramación o devolución de la seña.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="font-black text-amber-700">•</span>
                    <span><strong>Depósito de Garantía:</strong> Se solicitará al momento del ingreso al predio un <strong>depósito de garantía reembolsable</strong>, el cual se reintegrará íntegramente al finalizar el turno tras verificar que el predio y utilería se entregan en óptimas condiciones.</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <span className="font-black text-amber-700">•</span>
                    <span><strong>Horarios de Ingreso y Salida:</strong> Es de estricto cumplimiento respetar los horarios pactados de inicio y finalización del turno contratado (sin tolerancia para permanencia fuera de hora).</span>
                  </li>
                </ul>

                {/* Checkbox obligatorio de aceptación */}
                <div className="pt-2 border-t border-amber-200/80">
                  <label className="flex items-start gap-2.5 cursor-pointer text-slate-900 font-bold select-none text-xs">
                    <input
                      type="checkbox"
                      required
                      checked={aceptaReglamento}
                      onChange={(e) => setAceptaReglamento(e.target.checked)}
                      className="mt-0.5 rounded text-brand-600 focus:ring-brand-500 w-4 h-4 shrink-0"
                    />
                    <span>He leído, comprendo y acepto íntegramente el Reglamento de Uso y Condiciones del predio RomaEventos.</span>
                  </label>
                </div>
              </div>

              {/* Botón de Enviar Reserva */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={enviando || !aceptaReglamento}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-sm shadow-md transition-all flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-5 h-5 text-white" />
                  {enviando ? 'Generando documento y mensaje...' : 'Solicitar Reserva, Descargar Doc y Notificar por WhatsApp'}
                </button>
                <p className="text-[11px] text-center text-slate-400 mt-2">
                  Al confirmar, se descargará automáticamente tu documento oficial en PDF y se notificará al WhatsApp del dueño: <strong>{NUMERO_DUENO_MOSTRAR}</strong>.
                </p>
              </div>
            </form>
          </div>
        ) : (
          /* Pantalla de Éxito */
          <div className="text-center py-4 overflow-y-auto pr-1">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-600 bg-brand-50 px-3 py-1 rounded-full">
              RomaEventos
            </span>

            <h3 className="text-2xl font-black text-slate-900 mt-2 mb-1">
              ¡Solicitud de Reserva Registrada!
            </h3>
            <p className="text-xs text-slate-600 mb-3">
              Hemos asignado tu turno con estado provisorio:
            </p>

            {/* Badge de Estado PENDIENTE */}
            <div className="inline-block px-4 py-1.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 font-extrabold text-xs mb-4">
              ESTADO: PENDIENTE (Esperando pago de seña en efectivo)
            </div>

            {/* AVISO DE DOCUMENTO DESCARGADO */}
            <div className="bg-sky-50 border border-sky-200 p-3.5 rounded-2xl mb-4 text-left text-xs text-sky-950 flex items-start gap-3">
              <FileText className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-extrabold text-sky-900 block text-xs">
                  📄 ¡Documento de Información de la Reserva generado y descargado!
                </span>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                  Se ha descargado en tu dispositivo el comprobante oficial en PDF (<strong>Comprobante_Reserva_{reservaExitosa.codigo_reserva}_RomaEventos.pdf</strong>) con el desglose de precios y el reglamento aceptado.
                  <strong> Podés adjuntarlo en el chat de WhatsApp con el dueño.</strong>
                </p>
              </div>
            </div>

            {/* Código de Reserva */}
            <div className="bg-slate-50 border border-dashed border-slate-300 p-4 rounded-2xl mb-4 text-left text-xs space-y-1">
              <span className="text-[11px] font-bold text-slate-500 uppercase block">
                Código Único de Reserva:
              </span>
              <span className="text-2xl font-black text-brand-600 tracking-wider font-mono block">
                {reservaExitosa.codigo_reserva}
              </span>
              <p className="text-slate-500 text-[11px]">
                Titular: <strong>{nombre}</strong> | Fecha: <strong>{datosCotizacion.fecha_evento}</strong> ({datosCotizacion.turno.nombre})
              </p>
            </div>

            {/* AVISO IMPORTANTE: PAGO EN EFECTIVO Y CAMBIO A OCUPADO/RESERVADO */}
            <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl mb-5 text-left text-xs text-emerald-900 space-y-2">
              <div className="font-extrabold text-sm text-emerald-800 flex items-center gap-1.5">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                Cómo se confirma tu reserva:
              </div>
              <p className="text-xs leading-relaxed text-slate-700">
                1. La reserva permanece en estado <strong>PENDIENTE</strong> para guardar tu solicitud temporalmente.
              </p>
              <p className="text-xs leading-relaxed text-slate-700">
                2. Deberás abonar el <strong>30% de seña en EFECTIVO</strong> (monto requerido: <strong>${datosCotizacion.monto_sena_sugerido.toLocaleString('es-AR')}</strong>) directamente al dueño de <strong>RomaEventos</strong>.
              </p>
              <p className="text-xs leading-relaxed text-slate-700">
                3. Una vez que el dueño tenga en su poder la plata de la seña en efectivo, <strong>cambiará manualmente el estado a OCUPADO / RESERVADO</strong>, bloqueando la fecha para que nadie más la use.
              </p>
            </div>

            {/* Botón WhatsApp */}
            {whatsappUrlGenerado && (
              <div className="mb-4">
                <a
                  href={whatsappUrlGenerado}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2.5 shadow-md shadow-emerald-600/20 transition-all transform hover:-translate-y-0.5"
                >
                  <MessageCircle className="w-5 h-5" />
                  Abrir WhatsApp y Enviar Información al Dueño ({NUMERO_DUENO_MOSTRAR})
                </a>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={handleDescargarComprobanteManual}
                className="flex-1 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
              >
                <Download className="w-4 h-4 text-sky-400" />
                Descargar de nuevo Documento PDF
              </button>
              <button
                type="button"
                onClick={onClose}
                className="py-3 px-6 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
