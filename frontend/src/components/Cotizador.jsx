import React, { useState, useEffect, useRef } from 'react';
import { Calendar, Clock, Download, Plus, Minus, ArrowRight, CheckCircle2, AlertCircle, Sliders, Armchair, Package } from 'lucide-react';
import { api } from '../services/api';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

export default function Cotizador({ turnos, productos, onIniciarReserva }) {
  const [fechaEvento, setFechaEvento] = useState('');
  const [selectedTurnoId, setSelectedTurnoId] = useState(null);
  const [cantidades, setCantidades] = useState({});
  const [clienteNombre, setClienteNombre] = useState('');
  const [descargandoPdf, setDescargandoPdf] = useState(false);
  const [pdfPendiente, setPdfPendiente] = useState(null); // { blob, fileName } para confirmación cuando aplica
  const [alerta, setAlerta] = useState(null);

  // Control de visibilidad de barra flotante móvil
  const [mostrarBarraMovil, setMostrarBarraMovil] = useState(false);
  const [enCotizador, setEnCotizador] = useState(false);
  const [resumenVisible, setResumenVisible] = useState(false);
  const seccionRef = useRef(null);
  const resumenRef = useRef(null);

  useEffect(() => {
    if (turnos && turnos.length > 0 && !selectedTurnoId) {
      setSelectedTurnoId(turnos[0].id);
    }
  }, [turnos]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const obsSeccion = new IntersectionObserver(
      ([entry]) => setEnCotizador(entry.isIntersecting),
      { threshold: 0.08 }
    );
    const obsResumen = new IntersectionObserver(
      ([entry]) => setResumenVisible(entry.isIntersecting),
      { threshold: 0.25 }
    );

    if (seccionRef.current) obsSeccion.observe(seccionRef.current);
    if (resumenRef.current) obsResumen.observe(resumenRef.current);

    return () => {
      obsSeccion.disconnect();
      obsResumen.disconnect();
    };
  }, []);

  useEffect(() => {
    setMostrarBarraMovil(enCotizador && !resumenVisible);
  }, [enCotizador, resumenVisible]);

  const turnoSeleccionado = turnos.find(t => t.id === selectedTurnoId) || turnos[0];

  const handleCantidadChange = (prodId, delta, maxStock) => {
    setCantidades(prev => {
      const actual = prev[prodId] || 0;
      const nuevo = Math.max(0, Math.min(maxStock, actual + delta));
      return { ...prev, [prodId]: nuevo };
    });
  };

  const handleSliderChange = (prodId, valor, maxStock) => {
    const nuevo = Math.max(0, Math.min(maxStock, isNaN(valor) ? 0 : valor));
    setCantidades(prev => ({ ...prev, [prodId]: nuevo }));
  };

  // Cálculos en vivo
  const costoQuincho = turnoSeleccionado ? parseFloat(turnoSeleccionado.precio_base) : 0;
  let costoAdicionales = 0;
  const itemsSeleccionados = [];

  productos.forEach(prod => {
    const cant = cantidades[prod.id] || 0;
    if (cant > 0) {
      const subtotal = cant * parseFloat(prod.precio_unitario);
      costoAdicionales += subtotal;
      itemsSeleccionados.push({
        producto_id: prod.id,
        nombre: prod.nombre,
        cantidad: cant,
        precio_unitario: parseFloat(prod.precio_unitario),
        subtotal
      });
    }
  });

  const costoTotal = costoQuincho + costoAdicionales;
  const senaRequerida = Math.round(costoTotal * 0.30);

  const generarBlobLocalPdf = () => {
    const doc = new jsPDF();
    doc.setFillColor(23, 59, 94);
    doc.rect(14, 10, 182, 22, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('RomaEventos - PRESUPUESTO ESTIMADO', 20, 20);
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'normal');
    doc.text('Incluye: Pileta | Baños (Damas 3 cub.+ducha / Caballeros) | Asador c/ bacha | Horno Pizzero | 100 Sillas y 5 Tablones', 20, 27);

    doc.setTextColor(38, 38, 38);
    doc.setFontSize(10);
    doc.text(`Cliente: ${clienteNombre || 'Cliente Particular'}`, 14, 40);
    doc.text(`Fecha estimada: ${fechaEvento || 'A convenir'}`, 14, 46);
    doc.text(`Turno: ${turnoSeleccionado.nombre} (${turnoSeleccionado.hora_inicio?.slice(0, 5)} a ${turnoSeleccionado.hora_fin?.slice(0, 5)} hs)`, 14, 52);
    doc.text('Validez: 7 días corridos', 130, 40);

    const tableBody = [
      [`Alquiler Base (${turnoSeleccionado.nombre})`, '1', `$${costoQuincho.toLocaleString('es-AR')}`, `$${costoQuincho.toLocaleString('es-AR')}`]
    ];

    itemsSeleccionados.forEach(item => {
      tableBody.push([
        item.nombre,
        String(item.cantidad),
        `$${item.precio_unitario.toLocaleString('es-AR')}`,
        `$${item.subtotal.toLocaleString('es-AR')}`
      ]);
    });

    doc.autoTable({
      startY: 60,
      head: [['Concepto / Adicional', 'Cant.', 'Precio Unit.', 'Subtotal']],
      body: tableBody,
      headStyles: { fillColor: [23, 59, 94] },
      styles: { font: 'helvetica', fontSize: 9 }
    });

    const finalY = doc.lastAutoTable.finalY + 10;
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`TOTAL ESTIMADO: $${costoTotal.toLocaleString('es-AR')}`, 120, finalY);
    doc.setFontSize(10);
    doc.setTextColor(192, 0, 0);
    doc.text(`Seña sugerida (30%): $${senaRequerida.toLocaleString('es-AR')}`, 120, finalY + 6);

    return doc.output('blob');
  };

  const descargarViaAnchor = (blob, fileName) => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  };

  const guardarConSelectorNativo = async (blob, fileName) => {
    const handle = await window.showSaveFilePicker({
      suggestedName: fileName,
      types: [
        {
          description: 'Documento PDF',
          accept: { 'application/pdf': ['.pdf'] }
        }
      ]
    });
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
  };

  const handleDescargarPdf = async () => {
    setDescargandoPdf(true);
    setAlerta(null);

    const fileName = `Presupuesto_RomaEventos_${(turnoSeleccionado?.nombre || 'Quincho').replace(/\s+/g, '_')}.pdf`;

    try {
      let blob;
      try {
        blob = await api.generarBlobPdfPresupuesto({
          cliente_nombre: clienteNombre.trim() || 'Cliente Particular',
          cliente_email: 'No informado',
          cliente_telefono: 'No informado',
          fecha_evento: fechaEvento || 'Fecha a convenir',
          turno_id: turnoSeleccionado.id,
          adicionales: itemsSeleccionados
        });
      } catch {
        blob = generarBlobLocalPdf();
      }

      if (typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function') {
        try {
          await guardarConSelectorNativo(blob, fileName);
          setAlerta({ tipo: 'exito', mensaje: '¡Presupuesto descargado con éxito!' });
          return;
        } catch (pickerErr) {
          if (pickerErr?.name === 'AbortError') {
            // El usuario canceló el diálogo "Guardar como": no mostrar mensaje de descarga
            return;
          }
          // Si venció el gesto del usuario tras esperar al servidor, pedir confirmación en modal
        }
      }

      setPdfPendiente({ blob, fileName });
    } catch {
      setAlerta({ tipo: 'error', mensaje: 'No se pudo generar el PDF. Por favor reintente.' });
    } finally {
      setDescargandoPdf(false);
    }
  };

  const handleConfirmarDescargaModal = async () => {
    if (!pdfPendiente) return;
    const { blob, fileName } = pdfPendiente;

    if (typeof window !== 'undefined' && typeof window.showSaveFilePicker === 'function') {
      try {
        await guardarConSelectorNativo(blob, fileName);
        setPdfPendiente(null);
        setAlerta({ tipo: 'exito', mensaje: '¡Presupuesto descargado con éxito!' });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') {
          setPdfPendiente(null);
          return;
        }
      }
    }

    descargarViaAnchor(blob, fileName);
    setPdfPendiente(null);
    setAlerta({ tipo: 'exito', mensaje: '¡Presupuesto descargado con éxito!' });
  };

  const handleProcederReserva = () => {
    if (!fechaEvento) {
      setAlerta({ tipo: 'error', mensaje: 'Seleccioná una fecha estimada en el Paso 1 antes de continuar.' });
      seccionRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }

    onIniciarReserva({
      fecha_evento: fechaEvento,
      turno: turnoSeleccionado,
      adicionales: itemsSeleccionados,
      total_quincho: costoQuincho,
      total_adicionales: costoAdicionales,
      total_general: costoTotal,
      monto_sena_sugerido: senaRequerida,
      cliente_nombre: clienteNombre,
      cliente_email: '',
      cliente_telefono: ''
    });
  };

  const scrollToResumen = () => {
    resumenRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <section id="cotizador" ref={seccionRef} className="py-12 sm:py-16 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Encabezado limpio */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
            Presupuestador en Vivo
          </h2>
          <p className="text-sm text-slate-500">
            Elegí fecha, turno y adicionales extra si necesitás superar el mobiliario incluido.
          </p>
        </div>

        {alerta && (
          <div className={`max-w-4xl mx-auto mb-6 p-3.5 rounded-2xl flex items-center gap-2.5 text-xs sm:text-sm font-semibold ${
            alerta.tipo === 'exito' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}>
            {alerta.tipo === 'exito' ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />}
            <span>{alerta.mensaje}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Columna Izquierda: 3 Pasos */}
          <div className="lg:col-span-7 space-y-5">
            {/* Paso 1: Fecha */}
            <div className="bg-[#F8FAFC] p-5 rounded-2xl border border-slate-200">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 mb-3.5 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#173B5E]" />
                1. Fecha del evento
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Fecha estimada *
                  </label>
                  <input
                    type="date"
                    min={new Date().toISOString().split('T')[0]}
                    value={fechaEvento}
                    onChange={(e) => setFechaEvento(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:ring-2 focus:ring-[#173B5E] focus:outline-none bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nombre (opcional para PDF)
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Juan Pérez"
                    value={clienteNombre}
                    onChange={(e) => setClienteNombre(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-slate-800 text-sm focus:ring-2 focus:ring-[#173B5E] focus:outline-none bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Paso 2: Turno */}
            <div className="bg-[#F8FAFC] p-5 rounded-2xl border border-slate-200">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 mb-3.5 flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-600" />
                2. Turno
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {turnos.map(turno => {
                  const isSelected = selectedTurnoId === turno.id;
                  return (
                    <button
                      key={turno.id}
                      type="button"
                      onClick={() => setSelectedTurnoId(turno.id)}
                      className={`text-left p-3.5 rounded-2xl border-2 transition-all ${
                        isSelected
                          ? 'border-[#173B5E] bg-sky-50/60 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-bold text-sm text-slate-900">{turno.nombre}</span>
                        <span className="text-sm font-extrabold text-[#173B5E]">
                          ${parseFloat(turno.precio_base).toLocaleString('es-AR')}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{turno.hora_inicio?.slice(0, 5)} a {turno.hora_fin?.slice(0, 5)} hs</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Paso 3: Adicionales (Sillas y Tablones extra) */}
            <div className="bg-[#F8FAFC] p-5 rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between gap-2 mb-1">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#173B5E]" />
                  3. Adicionales (Sillas y Tablones extra)
                </h3>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Tu alquiler ya incluye 100 sillas y 5 tablones. Deslizá o usá +/- solo si necesitás más.
              </p>

              <div className="space-y-3">
                {productos.map(prod => {
                  const cant = cantidades[prod.id] || 0;
                  const subtotalItem = cant * parseFloat(prod.precio_unitario);
                  const esSilla = prod.nombre.toLowerCase().includes('silla');
                  const IconProd = esSilla ? Armchair : Package;

                  return (
                    <div
                      key={prod.id}
                      className={`p-4 bg-white rounded-2xl border transition-all ${
                        cant > 0 ? 'border-[#173B5E] ring-1 ring-[#173B5E]/15 shadow-xs' : 'border-slate-200'
                      }`}
                    >
                      {/* Diseño horizontal limpio sin foto angosta */}
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="p-2 rounded-xl bg-slate-100 text-[#173B5E] shrink-0 mt-0.5">
                            <IconProd className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-slate-900 leading-snug">
                              {prod.nombre}
                            </h4>
                            <div className="flex flex-wrap items-center gap-2 text-xs mt-0.5">
                              <span className="font-bold text-[#173B5E]">
                                ${parseFloat(prod.precio_unitario).toLocaleString('es-AR')} c/u
                              </span>
                              <span className="text-slate-300">•</span>
                              <span className="text-slate-500">
                                Stock máx: {prod.stock_total} u.
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`px-2.5 py-1 rounded-xl text-xs font-extrabold inline-block ${
                            cant > 0 ? 'bg-[#173B5E] text-white' : 'bg-slate-100 text-slate-500'
                          }`}>
                            {cant} u.
                          </span>
                          {cant > 0 && (
                            <div className="text-xs font-bold text-emerald-700 mt-1">
                              +${subtotalItem.toLocaleString('es-AR')}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Controles - / + cómodos junto al slider */}
                      <div className="flex items-center gap-2.5 bg-slate-50 px-3 py-2 rounded-xl border border-slate-100">
                        <button
                          type="button"
                          onClick={() => handleCantidadChange(prod.id, -1, prod.stock_total)}
                          disabled={cant === 0}
                          aria-label="Restar unidad"
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-35 text-slate-700 flex items-center justify-center shrink-0"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>

                        <input
                          type="range"
                          min="0"
                          max={prod.stock_total}
                          step="1"
                          value={cant}
                          onChange={(e) => handleSliderChange(prod.id, parseInt(e.target.value, 10), prod.stock_total)}
                          className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#173B5E]"
                        />

                        <button
                          type="button"
                          onClick={() => handleCantidadChange(prod.id, 1, prod.stock_total)}
                          disabled={cant >= prod.stock_total}
                          aria-label="Sumar unidad"
                          className="w-8 h-8 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-35 text-[#173B5E] flex items-center justify-center shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Columna Derecha: Tarjeta Oscura de Resumen Final */}
          <div id="resumen-cotizacion" ref={resumenRef} className="lg:col-span-5 lg:sticky lg:top-20">
            <div className="bg-[#173B5E] text-white p-6 rounded-2xl shadow-xl border border-slate-800/30">
              <div className="flex items-center justify-between pb-3.5 border-b border-white/15">
                <span className="text-xs font-bold uppercase tracking-wider text-sky-200">
                  Resumen de Cotización
                </span>
                <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-semibold">
                  En vivo
                </span>
              </div>

              {/* Turno */}
              <div className="py-3.5 border-b border-white/15">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-100 font-medium">
                    {turnoSeleccionado?.nombre || 'Turno'}
                  </span>
                  <span className="font-bold">
                    ${costoQuincho.toLocaleString('es-AR')}
                  </span>
                </div>
                <div className="text-xs text-sky-200/80 mt-0.5">
                  {turnoSeleccionado?.hora_inicio?.slice(0, 5)} a {turnoSeleccionado?.hora_fin?.slice(0, 5)} hs • Fecha: {fechaEvento || 'a elegir'}
                </div>
              </div>

              {/* Adicionales */}
              <div className="py-3.5 border-b border-white/15">
                <div className="flex justify-between items-center text-sm mb-1.5">
                  <span className="text-slate-100 font-medium">Adicionales extra</span>
                  <span className="font-bold">
                    ${costoAdicionales.toLocaleString('es-AR')}
                  </span>
                </div>

                {itemsSeleccionados.length === 0 ? (
                  <p className="text-xs text-sky-200/70">Sin unidades adicionales extra.</p>
                ) : (
                  <div className="space-y-1 max-h-28 overflow-y-auto">
                    {itemsSeleccionados.map((item, idx) => (
                      <div key={idx} className="flex justify-between text-xs text-sky-100/90">
                        <span className="truncate pr-2">{item.cantidad}x {item.nombre}</span>
                        <span className="shrink-0">${item.subtotal.toLocaleString('es-AR')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Total y Seña */}
              <div className="pt-4 pb-5">
                <div className="flex justify-between items-baseline mb-2.5">
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-200">Total Estimado</span>
                  <span className="text-3xl font-extrabold tracking-tight">
                    ${costoTotal.toLocaleString('es-AR')}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs bg-white/10 px-3.5 py-2.5 rounded-xl">
                  <span className="text-sky-100">Seña para reservar (30% efectivo):</span>
                  <span className="font-extrabold text-emerald-300 text-sm">
                    ${senaRequerida.toLocaleString('es-AR')}
                  </span>
                </div>
              </div>

              {/* Botones de acción */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleProcederReserva}
                  className="w-full py-3.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-sm shadow-md flex items-center justify-center gap-2 transition-all"
                >
                  <span>Solicitar Reserva por WhatsApp</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleDescargarPdf}
                  disabled={descargandoPdf}
                  className="w-full py-2.5 px-4 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/15 flex items-center justify-center gap-2 transition-all"
                >
                  <Download className="w-4 h-4 text-sky-300" />
                  <span>{descargandoPdf ? 'Generando PDF...' : 'Descargar Presupuesto en PDF'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Confirmación de Descarga (fallback si el navegador no soporta selector nativo o venció el gesto) */}
      {pdfPendiente && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="space-y-1">
              <h4 className="text-base font-extrabold text-slate-900">
                Descargar Presupuesto en PDF
              </h4>
              <p className="text-xs text-slate-600">
                Tu presupuesto por <strong>${costoTotal.toLocaleString('es-AR')}</strong> ({turnoSeleccionado?.nombre}) está listo. ¿Querés descargarlo ahora?
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleConfirmarDescargaModal}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#173B5E] hover:bg-[#122f4b] text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4 text-sky-300" />
                <span>Aceptar y descargar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPdfPendiente(null);
                  setAlerta(null);
                }}
                className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barra Flotante Inferior en Móvil */}
      {mostrarBarraMovil && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#173B5E]/95 backdrop-blur-md text-white border-t border-white/15 px-4 py-3 shadow-2xl">
          <div className="max-w-lg mx-auto flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] uppercase tracking-wider text-sky-200 font-bold block">
                Total Estimado ({turnoSeleccionado?.nombre})
              </span>
              <span className="text-lg font-extrabold leading-none">
                ${costoTotal.toLocaleString('es-AR')}
              </span>
            </div>
            <button
              type="button"
              onClick={scrollToResumen}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 shadow-sm"
            >
              <span>Ver resumen / Reservar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
