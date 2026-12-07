import React, { useState, useEffect } from 'react';
import { Calculator, Calendar, Clock, DollarSign, Download, Plus, Minus, ArrowRight, ShieldCheck, CheckCircle2, AlertCircle, Sliders } from 'lucide-react';
import { api } from '../services/api';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';

export default function Cotizador({ turnos, productos, onIniciarReserva }) {
  const [fechaEvento, setFechaEvento] = useState('');
  const [selectedTurnoId, setSelectedTurnoId] = useState(null);
  const [cantidades, setCantidades] = useState({});
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteEmail, setClienteEmail] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [descargandoPdf, setDescargandoPdf] = useState(false);
  const [alerta, setAlerta] = useState(null);

  // Seleccionar el primer turno por defecto si no hay ninguno seleccionado
  useEffect(() => {
    if (turnos && turnos.length > 0 && !selectedTurnoId) {
      setSelectedTurnoId(turnos[0].id);
    }
  }, [turnos]);

  // Turno seleccionado actualmente
  const turnoSeleccionado = turnos.find(t => t.id === selectedTurnoId) || turnos[0];

  // Manejar incremento y decremento de productos adicionales
  const handleCantidadChange = (prodId, delta, maxStock) => {
    setCantidades(prev => {
      const actual = prev[prodId] || 0;
      const nuevo = Math.max(0, Math.min(maxStock, actual + delta));
      return { ...prev, [prodId]: nuevo };
    });
  };

  // Manejar cambio por botón deslizante (Slider)
  const handleSliderChange = (prodId, valor, maxStock) => {
    const nuevo = Math.max(0, Math.min(maxStock, isNaN(valor) ? 0 : valor));
    setCantidades(prev => ({ ...prev, [prodId]: nuevo }));
  };

  // Cálculo de subtotales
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

  // Descarga del Presupuesto en PDF
  const handleDescargarPdf = async () => {
    setDescargandoPdf(true);
    setAlerta(null);

    try {
      // 1. Intentar descargar a través del backend oficial
      await api.descargarPdfPresupuesto({
        cliente_nombre: clienteNombre.trim() || 'Cliente Particular',
        cliente_email: clienteEmail.trim() || 'No informado',
        cliente_telefono: clienteTelefono.trim() || 'No informado',
        fecha_evento: fechaEvento || 'Fecha a convenir',
        turno_id: turnoSeleccionado.id,
        adicionales: itemsSeleccionados
      });
      setAlerta({ tipo: 'exito', mensaje: '¡Presupuesto descargado con éxito!' });
    } catch (err) {
      // 2. Si falla la descarga del backend por conexión, generar con jsPDF directamente en el navegador
      try {
        const doc = new jsPDF();
        
        // Header
        doc.setFillColor(31, 78, 121);
        doc.rect(14, 10, 182, 22, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text('RomaEventos - PRESUPUESTO ESTIMADO', 20, 20);
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text('Incluye: Pileta | Baños (Mujeres 3 cub.+ducha / Varones) | Asador c/ bacha | Horno Pizzero | 100 Sillas y 5 Tablones', 20, 27);

        // Datos del cliente y evento
        doc.setTextColor(38, 38, 38);
        doc.setFontSize(10);
        doc.text(`Cliente: ${clienteNombre || 'Cliente Particular'}`, 14, 40);
        doc.text(`Fecha estimada: ${fechaEvento || 'A convenir'}`, 14, 46);
        doc.text(`Turno: ${turnoSeleccionado.nombre} (${turnoSeleccionado.hora_inicio?.slice(0, 5)} a ${turnoSeleccionado.hora_fin?.slice(0, 5)} hs)`, 14, 52);
        doc.text(`Validez: 7 días corridos`, 130, 40);

        // Tabla de Desglose
        const tableBody = [
          [`Alquiler Base del Quincho (${turnoSeleccionado.nombre})`, '1', `$${costoQuincho.toLocaleString('es-AR')}`, `$${costoQuincho.toLocaleString('es-AR')}`]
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
          head: [['Concepto / Utilería', 'Cant.', 'Precio Unit.', 'Subtotal']],
          body: tableBody,
          headStyles: { fillColor: [31, 78, 121] },
          styles: { font: 'helvetica', fontSize: 9 }
        });

        const finalY = doc.lastAutoTable.finalY + 10;
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text(`TOTAL ESTIMADO: $${costoTotal.toLocaleString('es-AR')}`, 120, finalY);
        doc.setFontSize(10);
        doc.setTextColor(192, 0, 0);
        doc.text(`Seña sugerida (30%): $${senaRequerida.toLocaleString('es-AR')}`, 120, finalY + 6);

        doc.save(`Presupuesto_Quincho_${turnoSeleccionado.nombre.replace(/\s+/g, '_')}.pdf`);
        setAlerta({ tipo: 'exito', mensaje: '¡Presupuesto generado y descargado en PDF!' });
      } catch (clientPdfErr) {
        setAlerta({ tipo: 'error', mensaje: 'No se pudo generar el PDF. Por favor reintente.' });
      }
    } finally {
      setDescargandoPdf(false);
    }
  };

  // Pasar a la confirmación formal de la reserva
  const handleProcederReserva = () => {
    if (!fechaEvento) {
      setAlerta({ tipo: 'error', mensaje: 'Por favor seleccione una fecha para su evento antes de continuar.' });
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
      cliente_email: clienteEmail,
      cliente_telefono: clienteTelefono
    });
  };

  return (
    <section id="cotizador" className="py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Title */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 text-brand-600 text-xs font-bold uppercase tracking-wider mb-3">
            <Calculator className="w-4 h-4 text-brand-500" />
            Presupuestador en Vivo
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4">
            Armá tu presupuesto a medida
          </h2>
          <p className="text-base text-slate-600">
            Elegí la fecha y el turno que mejor se adapte a tu festejo. El alquiler ya incluye <strong>100 sillas, 5 tablones y 1 horno pizzero</strong>; si necesitás más, podés agregar adicionales abajo.
          </p>
        </div>

        {/* Notification Alert */}
        {alerta && (
          <div className={`max-w-4xl mx-auto mb-8 p-4 rounded-xl flex items-center gap-3 text-sm font-medium ${
            alerta.tipo === 'exito' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}>
            {alerta.tipo === 'exito' ? <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" /> : <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />}
            <span>{alerta.mensaje}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start max-w-6xl mx-auto">
          {/* Main Controls (Left Column) */}
          <div className="lg:col-span-7 space-y-8">
            {/* Paso 1: Fecha del Evento */}
            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-brand-500" />
                1. Seleccioná la Fecha Estimada
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Fecha del Evento *
                  </label>
                  <input
                    type="date"
                    min={new Date().toISOString().split('T')[0]}
                    value={fechaEvento}
                    onChange={(e) => setFechaEvento(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-800 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tu Nombre o Empresa (opcional para el PDF)
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Juan Pérez"
                    value={clienteNombre}
                    onChange={(e) => setClienteNombre(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-slate-800 text-sm focus:ring-2 focus:ring-brand-500 focus:outline-none bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Paso 2: Selección de Turno */}
            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
              <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                <Clock className="w-5 h-5 text-sky-500" />
                2. Elegí el Turno del Quincho (Tarifa Base)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {turnos.map(turno => {
                  const isSelected = selectedTurnoId === turno.id;
                  return (
                    <div
                      key={turno.id}
                      onClick={() => setSelectedTurnoId(turno.id)}
                      className={`cursor-pointer p-4 rounded-xl border-2 transition-all relative ${
                        isSelected 
                          ? 'border-brand-500 bg-brand-50/50 shadow-sm' 
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <span className="font-bold text-sm text-slate-900">{turno.nombre}</span>
                        <span className="text-sm font-extrabold text-brand-600">
                          ${parseFloat(turno.precio_base).toLocaleString('es-AR')}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mb-1.5 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {turno.hora_inicio?.slice(0, 5)} a {turno.hora_fin?.slice(0, 5)} hs
                      </div>
                      <p className="text-[11px] text-slate-600 leading-tight">
                        {turno.descripcion}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Paso 3: Mobiliario y Utilería Adicional */}
            <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200">
              <div className="flex items-center justify-between mb-1">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-brand-500" />
                  3. ¿Necesitás más Sillas o Tablones? (Adicionales opcionales)
                </h3>
              </div>
              <p className="text-xs text-slate-500 mb-5">
                Recordá que el alquiler ya incluye <strong>100 sillas, 5 tablones y 1 horno pizzero</strong>. Usá el botón deslizante solo si necesitás agregar unidades adicionales.
              </p>

              <div className="space-y-4">
                {productos.map(prod => {
                  const cant = cantidades[prod.id] || 0;
                  const subtotalItem = cant * parseFloat(prod.precio_unitario);
                  const porcentajeStock = Math.round((cant / prod.stock_total) * 100);

                  return (
                    <div 
                      key={prod.id}
                      className={`p-4 bg-white rounded-2xl border transition-all ${
                        cant > 0 ? 'border-brand-300 shadow-sm ring-1 ring-brand-100' : 'border-slate-200'
                      }`}
                    >
                      {/* Cabecera del producto */}
                      <div className="flex items-center justify-between gap-3 mb-3">
                        <div className="flex items-center gap-3">
                          <img 
                            src={prod.imagen_url || 'https://images.unsplash.com/photo-1503602642458-232111445657?w=100'} 
                            alt={prod.nombre} 
                            className="w-12 h-12 rounded-xl object-cover border border-slate-100 shrink-0 shadow-xs"
                          />
                          <div>
                            <h4 className="text-sm font-bold text-slate-900">{prod.nombre}</h4>
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-semibold text-brand-600">
                                ${parseFloat(prod.precio_unitario).toLocaleString('es-AR')} c/u
                              </span>
                              <span className="text-slate-400">•</span>
                              <span className="text-slate-500">
                                Stock disp: <strong>{prod.stock_total} u.</strong>
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Indicador numérico destacado */}
                        <div className="text-right shrink-0">
                          <div className={`px-2.5 py-1 rounded-lg text-xs font-black inline-block ${
                            cant > 0 ? 'bg-brand-500 text-white shadow-xs' : 'bg-slate-100 text-slate-400'
                          }`}>
                            {cant} {cant === 1 ? 'unidad' : 'unidades'}
                          </div>
                          {cant > 0 && (
                            <div className="text-xs font-bold text-slate-700 mt-0.5">
                              ${subtotalItem.toLocaleString('es-AR')}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Control Deslizante (Slider por unidad) */}
                      <div className="bg-slate-50/80 p-3 rounded-xl border border-slate-100 space-y-2">
                        <div className="flex items-center gap-3">
                          {/* Botón rápido -1 */}
                          <button
                            type="button"
                            onClick={() => handleCantidadChange(prod.id, -1, prod.stock_total)}
                            disabled={cant === 0}
                            className="w-7 h-7 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-30 text-slate-700 font-bold flex items-center justify-center shrink-0 transition-all text-xs shadow-2xs"
                            title="Restar 1"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>

                          {/* Slider Range interactivo */}
                          <div className="flex-1 relative flex items-center">
                            <input
                              type="range"
                              min="0"
                              max={prod.stock_total}
                              step="1"
                              value={cant}
                              onChange={(e) => handleSliderChange(prod.id, parseInt(e.target.value, 10), prod.stock_total)}
                              className="w-full h-2.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-400 transition-all"
                            />
                          </div>

                          {/* Botón rápido +1 */}
                          <button
                            type="button"
                            onClick={() => handleCantidadChange(prod.id, 1, prod.stock_total)}
                            disabled={cant >= prod.stock_total}
                            className="w-7 h-7 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-30 text-brand-600 font-bold flex items-center justify-center shrink-0 transition-all text-xs shadow-2xs"
                            title="Sumar 1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Etiquetas de escala del slider */}
                        <div className="flex justify-between text-[10px] text-slate-400 font-medium px-1">
                          <span>0 u.</span>
                          <span>Mitad ({Math.floor(prod.stock_total / 2)} u.)</span>
                          <span className="font-semibold text-slate-500">Máx: {prod.stock_total} u.</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Summary Card (Right Column) */}
          <div className="lg:col-span-5 sticky top-28">
            <div className="bg-slate-900 text-white p-7 rounded-3xl shadow-xl border border-slate-800">
              <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Resumen de Cotización
                </span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-semibold">
                  En tiempo real
                </span>
              </div>

              {/* Detalle Quincho */}
              <div className="py-4 border-b border-slate-800">
                <div className="flex justify-between items-center text-sm mb-1">
                  <span className="text-slate-300 font-medium">
                    Quincho ({turnoSeleccionado?.nombre || 'Turno'})
                  </span>
                  <span className="font-bold text-white">
                    ${costoQuincho.toLocaleString('es-AR')}
                  </span>
                </div>
                <div className="text-xs text-slate-400">
                  {turnoSeleccionado?.hora_inicio?.slice(0, 5)} a {turnoSeleccionado?.hora_fin?.slice(0, 5)} hs
                </div>
              </div>

              {/* Detalle Mobiliario */}
              <div className="py-4 border-b border-slate-800">
                <div className="flex justify-between items-center text-sm mb-2">
                  <span className="text-slate-300 font-medium">Mobiliario adicional</span>
                  <span className="font-bold text-white">
                    ${costoAdicionales.toLocaleString('es-AR')}
                  </span>
                </div>

                {itemsSeleccionados.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">No agregaste elementos adicionales.</p>
                ) : (
                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {itemsSeleccionados.map((item, idx) => (
                      <div key={idx} className="flex justify-between text-xs text-slate-400">
                        <span>{item.cantidad}x {item.nombre}</span>
                        <span>${item.subtotal.toLocaleString('es-AR')}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Total y Seña */}
              <div className="pt-5 pb-6">
                <div className="flex justify-between items-baseline mb-2">
                  <span className="text-sm font-bold text-slate-300">TOTAL ESTIMADO:</span>
                  <span className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    ${costoTotal.toLocaleString('es-AR')}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs text-slate-400 bg-slate-800/60 p-3 rounded-xl border border-slate-700/60">
                  <span>Seña sugerida (30%):</span>
                  <span className="font-bold text-amber-400 text-sm">
                    ${senaRequerida.toLocaleString('es-AR')}
                  </span>
                </div>
              </div>

              {/* Recordatorio de Servicios Incluidos */}
              <div className="mb-6 p-3.5 rounded-xl bg-slate-800/40 border border-slate-700/40 text-[11px] text-slate-300 space-y-1">
                <div className="text-white font-bold mb-1">Incluido en el alquiler base:</div>
                <div>✓ Pileta de uso recreativo</div>
                <div>✓ Baño mujeres (3 cubículos c/ ducha) y varones aparte</div>
                <div>✓ Asador con bacha + 1 Horno pizzero</div>
                <div>✓ Cancha de fútbol y terreno amplio p/ estacionamiento</div>
                <div className="text-emerald-400 font-semibold">✓ 100 Sillas + 5 Tablones incluidos</div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleDescargarPdf}
                  disabled={descargandoPdf}
                  className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs sm:text-sm border border-slate-700 flex items-center justify-center gap-2 transition-all"
                >
                  <Download className="w-4 h-4 text-sky-400" />
                  {descargandoPdf ? 'Generando PDF...' : 'Descargar Presupuesto en PDF'}
                </button>

                <button
                  type="button"
                  onClick={handleProcederReserva}
                  className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-brand-500 to-sky-500 hover:from-brand-600 hover:to-sky-600 text-white font-extrabold text-sm shadow-lg shadow-brand-500/20 flex items-center justify-center gap-2 transition-all transform hover:-translate-y-0.5"
                >
                  Solicitar Reserva con esta Cotización
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
