import React, { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, CheckCircle2, XCircle, Wrench, Sparkles, Clock } from 'lucide-react';
import { api } from '../services/api';

export default function CalendarioDisponibilidad({ turnos, onSeleccionarFechaTurno, refreshKey = 0 }) {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [disponibilidad, setDisponibilidad] = useState({ reservas: [], bloqueos: [] });
  const [loading, setLoading] = useState(false);

  // Cargar disponibilidad
  const cargarDisponibilidad = async () => {
    setLoading(true);
    try {
      const res = await api.getDisponibilidad();
      if (res.success) {
        setDisponibilidad(res.data);
      }
    } catch (err) {
      console.error('Error al cargar disponibilidad:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDisponibilidad();
  }, [refreshKey]);

  // Mes y Año actual
  const anio = currentDate.getFullYear();
  const mes = currentDate.getMonth(); // 0 a 11

  const nombreMes = new Intl.DateTimeFormat('es-AR', { month: 'long' }).format(currentDate);

  // Cambiar de mes
  const handleMesAnterior = () => {
    setCurrentDate(new Date(anio, mes - 1, 1));
  };

  const handleMesSiguiente = () => {
    setCurrentDate(new Date(anio, mes + 1, 1));
  };

  // Calcular días del mes
  const primerDiaSemana = new Date(anio, mes, 1).getDay(); // 0 = Domingo
  const diasEnMes = new Date(anio, mes + 1, 0).getDate();

  // Offset para que Lunes sea el primer día (0: Lun, 6: Dom)
  const offsetLunes = primerDiaSemana === 0 ? 6 : primerDiaSemana - 1;

  // Días vacíos previos
  const diasVacios = Array.from({ length: offsetLunes });

  // Lista de días del mes
  const diasDelMes = Array.from({ length: diasEnMes }, (_, i) => i + 1);

  // Helper para formatear YYYY-MM-DD
  const formatFechaIso = (dia) => {
    const mm = String(mes + 1).padStart(2, '0');
    const dd = String(dia).padStart(2, '0');
    return `${anio}-${mm}-${dd}`;
  };

  // Consultar estado de un turno en una fecha
  const getEstadoTurno = (fechaStr, turnoId) => {
    // 1. Bloqueo de calendario
    const bloqueado = disponibilidad.bloqueos.find(
      b => b.fecha?.slice(0, 10) === fechaStr && (b.turno_id === turnoId || b.turno_id === null)
    );
    if (bloqueado) {
      return { estado: 'BLOQUEADO', label: 'Mantenimiento', motivo: bloqueado.motivo };
    }

    // 2. Reserva confirmada, ocupada o pendiente
    const reservado = disponibilidad.reservas.find(
      r => r.fecha_evento?.slice(0, 10) === fechaStr && r.turno_id === turnoId
    );
    if (reservado) {
      const esPendiente = reservado.estado === 'PENDIENTE' || reservado.estado === 'PENDIENTE_SENA';
      return {
        estado: esPendiente ? 'PENDIENTE' : 'OCUPADO',
        label: esPendiente ? 'Pendiente' : 'Ocupado',
        codigo: reservado.codigo_reserva
      };
    }

    return { estado: 'DISPONIBLE', label: 'Libre' };
  };

  const hoyStr = new Date().toISOString().split('T')[0];

  return (
    <section id="calendario" className="py-20 bg-slate-50 border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 text-sky-600 text-xs font-bold uppercase tracking-wider mb-3">
            <CalendarIcon className="w-4 h-4 text-sky-500" />
            Disponibilidad en Tiempo Real
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4">
            Calendario de Turnos y Fechas
          </h2>
          <p className="text-base text-slate-600">
            Revisá qué días y turnos se encuentran libres. Hacé clic en cualquier turno disponible para iniciar tu presupuesto o reserva directamente.
          </p>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-center gap-6 mb-8 text-xs font-semibold text-slate-600">
          <div className="flex items-center gap-2">
            <div className="w-3.5 h-3.5 rounded-md bg-emerald-500"></div>
            <span>Disponible (Hacer clic para reservar)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3.5 h-3.5 rounded-md bg-rose-500"></div>
            <span>Ocupado / Reservado</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3.5 h-3.5 rounded-md bg-slate-400"></div>
            <span>Mantenimiento / Bloqueado</span>
          </div>
        </div>

        {/* Calendar Box */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden max-w-5xl mx-auto">
          {/* Navigation Bar */}
          <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
            <button
              onClick={handleMesAnterior}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors"
              title="Mes Anterior"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <h3 className="text-lg font-bold capitalize tracking-wide">
              {nombreMes} {anio}
            </h3>
            <button
              onClick={handleMesSiguiente}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors"
              title="Mes Siguiente"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Days of Week Header */}
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80 text-center py-2.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
            <span>Lun</span>
            <span>Mar</span>
            <span>Mié</span>
            <span>Jue</span>
            <span>Vie</span>
            <span>Sáb</span>
            <span>Dom</span>
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-px bg-slate-200">
            {/* Empty Offset Days */}
            {diasVacios.map((_, i) => (
              <div key={`empty-${i}`} className="bg-slate-50/40 min-h-[90px] sm:min-h-[110px]" />
            ))}

            {/* Actual Days */}
            {diasDelMes.map(dia => {
              const fechaStr = formatFechaIso(dia);
              const esPasado = fechaStr < hoyStr;
              const esHoy = fechaStr === hoyStr;

              return (
                <div
                  key={dia}
                  className={`bg-white p-2 min-h-[90px] sm:min-h-[110px] flex flex-col justify-between transition-colors ${
                    esPasado ? 'opacity-40 bg-slate-50' : 'hover:bg-slate-50/80'
                  }`}
                >
                  {/* Day Number */}
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={`text-xs font-extrabold w-6 h-6 flex items-center justify-center rounded-full ${
                      esHoy ? 'bg-brand-500 text-white shadow-sm' : 'text-slate-800'
                    }`}>
                      {dia}
                    </span>
                  </div>

                  {/* Turnos Badges */}
                  <div className="space-y-1">
                    {turnos.map(turno => {
                      const { estado, label } = getEstadoTurno(fechaStr, turno.id);
                      
                      let badgeColor = 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300 cursor-pointer';
                      if (estado === 'OCUPADO' || estado === 'RESERVADO') {
                        badgeColor = 'bg-rose-50 text-rose-700 border-rose-200 cursor-not-allowed opacity-90';
                      } else if (estado === 'PENDIENTE') {
                        badgeColor = 'bg-amber-50 text-amber-800 border-amber-200 cursor-not-allowed opacity-90';
                      } else if (estado === 'BLOQUEADO') {
                        badgeColor = 'bg-slate-100 text-slate-600 border-slate-200 cursor-not-allowed';
                      }

                      if (esPasado) {
                        badgeColor = 'bg-slate-100 text-slate-400 border-transparent cursor-not-allowed';
                      }

                      const handleTurnoClick = () => {
                        if (!esPasado && estado === 'DISPONIBLE') {
                          onSeleccionarFechaTurno(fechaStr, turno);
                        }
                      };

                      return (
                        <div
                          key={turno.id}
                          onClick={handleTurnoClick}
                          title={`${turno.nombre} (${turno.hora_inicio?.slice(0, 5)} a ${turno.hora_fin?.slice(0, 5)} hs): ${label}`}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border flex items-center justify-between truncate transition-all ${badgeColor}`}
                        >
                          <span className="truncate">
                            {turno.nombre.replace('Turno ', '')}
                          </span>
                          <span className="text-[9px] uppercase font-bold shrink-0 ml-1">
                            {label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
