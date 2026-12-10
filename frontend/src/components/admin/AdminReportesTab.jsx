import React, { useState, useEffect } from 'react';
import {
  FileBarChart2,
  Download,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Clock,
  XCircle,
  TrendingUp,
  Award,
  DollarSign,
  BarChart3,
  FileSpreadsheet,
  PieChart as PieChartIcon
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { api } from '../../services/api';

const COLORES_TURNOS = ['#173B5E', '#0ea5e9', '#10b981', '#f59e0b', '#6366f1'];

const formatPesos = (valor) => `$${Math.round(Number(valor || 0)).toLocaleString('es-AR')}`;

const formatPesosCorto = (valor) => {
  const n = Number(valor || 0);
  if (n >= 1000000) return `$${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `$${Math.round(n / 1000)}k`;
  return `$${n}`;
};

function TooltipFacturacion({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-slate-900 text-white p-3 rounded-xl shadow-xl border border-slate-700 text-xs space-y-1 min-w-[190px]">
      <div className="font-extrabold text-sky-300 border-b border-slate-700 pb-1">
        {d.nombre}
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-slate-300">Facturación total:</span>
        <span className="font-extrabold">{formatPesos(d.facturacion_total)}</span>
      </div>
      <div className="flex justify-between gap-4 text-[11px]">
        <span className="text-emerald-300">Cobrado:</span>
        <span className="font-bold text-emerald-300">{formatPesos(d.ingresos_cobrados)}</span>
      </div>
      <div className="flex justify-between gap-4 text-[11px]">
        <span className="text-amber-300">Proyectado:</span>
        <span className="font-bold text-amber-300">{formatPesos(d.ingresos_proyectados)}</span>
      </div>
      <div className="border-t border-slate-700 pt-1 flex justify-between gap-4 text-[11px]">
        <span className="text-slate-300">Cant. eventos:</span>
        <span className="font-bold">{d.cantidad_reservas}</span>
      </div>
      <div className="flex justify-between gap-4 text-[11px]">
        <span className="text-slate-300">Ticket promedio:</span>
        <span className="font-bold">{formatPesos(d.ticket_promedio)}</span>
      </div>
    </div>
  );
}

export default function AdminReportesTab({ onMensaje }) {
  const anioActual = new Date().getFullYear();
  const [vista, setVista] = useState('estadisticas'); // 'estadisticas' | 'seguimiento'

  // Estado Estadísticas y KPIs Anuales
  const [anioSeleccionado, setAnioSeleccionado] = useState(anioActual);
  const [compararAnterior, setCompararAnterior] = useState(false);
  const [loadingStats, setLoadingStats] = useState(false);
  const [exportando, setExportando] = useState('');
  const [stats, setStats] = useState(null);

  // Estado Seguimiento de Eventos (tabla clásica + motivos de rechazo)
  const [categoria, setCategoria] = useState('TODOS');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [loadingRep, setLoadingRep] = useState(false);
  const [descargandoPdfRep, setDescargandoPdfRep] = useState(false);
  const [reporte, setReporte] = useState({
    resumen: { total: 0, en_curso: 0, pendientes: 0, realizados: 0, rechazados: 0, total_senas: 0, total_facturado: 0 },
    reservas: []
  });

  const cargarEstadisticas = async (anio) => {
    setLoadingStats(true);
    try {
      const res = await api.getEstadisticasAnuales(anio);
      if (res.success && res.data) {
        setStats(res.data);
      } else {
        onMensaje({ tipo: 'error', texto: res.message || 'No se pudieron cargar las estadísticas anuales.' });
      }
    } catch {
      onMensaje({ tipo: 'error', texto: 'Error de conexión al calcular estadísticas.' });
    } finally {
      setLoadingStats(false);
    }
  };

  const cargarReporte = async () => {
    setLoadingRep(true);
    try {
      const res = await api.getReportesReservas({ categoria, desde, hasta });
      if (res.success && res.data) {
        setReporte(res.data);
      } else {
        onMensaje({ tipo: 'error', texto: res.message || 'No se pudo cargar el reporte.' });
      }
    } catch {
      onMensaje({ tipo: 'error', texto: 'Error de conexión al cargar reportes.' });
    } finally {
      setLoadingRep(false);
    }
  };

  useEffect(() => {
    cargarEstadisticas(anioSeleccionado);
  }, [anioSeleccionado]);

  useEffect(() => {
    if (vista === 'seguimiento') {
      cargarReporte();
    }
  }, [vista, categoria, desde, hasta]);

  const handleExportarAnual = async (formato) => {
    setExportando(formato);
    try {
      if (formato === 'csv') {
        await api.descargarCsvEstadisticas(anioSeleccionado);
        onMensaje({ tipo: 'exito', texto: `Resumen anual ${anioSeleccionado} exportado en CSV correctamente.` });
      } else {
        await api.descargarPdfEstadisticas(anioSeleccionado);
        onMensaje({ tipo: 'exito', texto: `Resumen anual ${anioSeleccionado} exportado en PDF correctamente.` });
      }
    } catch {
      onMensaje({ tipo: 'error', texto: `Error al exportar el resumen anual en ${formato.toUpperCase()}.` });
    } finally {
      setExportando('');
    }
  };

  const handleDescargarPdfSeguimiento = async () => {
    setDescargandoPdfRep(true);
    try {
      await api.descargarPdfReportes({ categoria, desde, hasta });
      onMensaje({ tipo: 'exito', texto: 'Reporte de eventos descargado en PDF correctamente.' });
    } catch {
      onMensaje({ tipo: 'error', texto: 'Error al generar el PDF del reporte.' });
    } finally {
      setDescargandoPdfRep(false);
    }
  };

  const kpis = stats?.kpis || {
    facturacion_total: 0,
    ingresos_cobrados: 0,
    ingresos_proyectados: 0,
    ingresos_base: 0,
    ingresos_adicionales: 0,
    cantidad_reservas: 0,
    reservas_confirmadas: 0,
    reservas_pendientes: 0,
    ticket_promedio: 0,
    mes_record: null
  };
  const mensual = stats?.mensual || [];
  const porTurno = stats?.por_turno || [];
  const porTurnoConDatos = porTurno.filter(t => t.cantidad > 0);
  const impactoAdicionales = stats?.impacto_adicionales || {
    ingresos_base: 0,
    ingresos_sillas: 0,
    ingresos_tablones: 0,
    ingresos_otros_adicionales: 0,
    total_adicionales: 0,
    porcentaje_adicionales: 0
  };
  const aniosDisponibles = stats?.anios_disponibles || [anioActual - 1, anioActual, anioActual + 1];

  const datosImpactoAdicionales = [
    { nombre: 'Tarifa Base Quincho', monto: impactoAdicionales.ingresos_base, color: '#173B5E' },
    { nombre: 'Sillas Extra', monto: impactoAdicionales.ingresos_sillas, color: '#0ea5e9' },
    { nombre: 'Tablones Extra', monto: impactoAdicionales.ingresos_tablones, color: '#10b981' },
    ...(impactoAdicionales.ingresos_otros_adicionales > 0
      ? [{ nombre: 'Otros Adicionales', monto: impactoAdicionales.ingresos_otros_adicionales, color: '#f59e0b' }]
      : [])
  ];

  const { resumen, reservas } = reporte;

  return (
    <div className="space-y-5">
      {/* Selector de Sub-vista (Estadísticas Gráficas vs Seguimiento Detallado) */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setVista('estadisticas')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all ${
              vista === 'estadisticas'
                ? 'bg-[#173B5E] text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Estadísticas y KPIs Anuales</span>
          </button>
          <button
            type="button"
            onClick={() => setVista('seguimiento')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all ${
              vista === 'seguimiento'
                ? 'bg-[#173B5E] text-white shadow-sm'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileBarChart2 className="w-4 h-4" />
            <span>Seguimiento y Motivos de Rechazo</span>
          </button>
        </div>

        <span className="text-[11px] font-semibold text-slate-500">
          Métricas calculadas solo sobre reservas comerciales (excluye estado Bloqueado).
        </span>
      </div>

      {vista === 'estadisticas' ? (
        <div className="space-y-6">
          {/* Barra Superior: Filtro por Año + Exportación Rápida */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#173B5E]" />
                <span className="text-xs font-extrabold text-slate-700">Año fiscal:</span>
                <select
                  value={anioSeleccionado}
                  onChange={(e) => setAnioSeleccionado(parseInt(e.target.value, 10))}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 bg-[#F8FAFC] text-xs font-extrabold text-[#173B5E] focus:outline-none focus:ring-2 focus:ring-[#173B5E]"
                >
                  {aniosDisponibles.map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>

              {loadingStats && (
                <span className="text-[11px] text-slate-400 font-medium animate-pulse">
                  Actualizando métricas...
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleExportarAnual('csv')}
                disabled={Boolean(exportando)}
                className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{exportando === 'csv' ? 'Exportando...' : 'Exportar Resumen Anual (CSV)'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportarAnual('pdf')}
                disabled={Boolean(exportando)}
                className="px-3.5 py-2 rounded-xl bg-[#173B5E] hover:bg-[#122f4b] text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 shadow-xs transition-colors"
              >
                <Download className="w-4 h-4 text-sky-300" />
                <span>{exportando === 'pdf' ? 'Generando PDF...' : 'PDF Anual'}</span>
              </button>
            </div>
          </div>

          {/* 1. Cuatro Tarjetas KPI de Resumen Anual */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* KPI 1: Facturación Total (Cobrado vs Proyectado) */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Facturación Total {anioSeleccionado}
                </span>
                <div className="p-2 rounded-xl bg-sky-50 text-[#173B5E]">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900">
                {formatPesos(kpis.facturacion_total)}
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                <span className="text-emerald-700 font-bold">
                  Cobrado: {formatPesos(kpis.ingresos_cobrados)}
                </span>
                <span className="text-amber-700 font-bold">
                  A cobrar: {formatPesos(kpis.ingresos_proyectados)}
                </span>
              </div>
            </div>

            {/* KPI 2: Cantidad de Reservas */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Cantidad de Reservas
                </span>
                <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-slate-900">
                {kpis.cantidad_reservas} {kpis.cantidad_reservas === 1 ? 'evento' : 'eventos'}
              </div>
              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                <span className="text-emerald-700 font-bold">
                  Confirmadas/Fin.: {kpis.reservas_confirmadas}
                </span>
                <span className="text-amber-700 font-bold">
                  Pendientes: {kpis.reservas_pendientes}
                </span>
              </div>
            </div>

            {/* KPI 3: Mes Récord */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Mes Récord (Mayor Fact.)
                </span>
                <div className="p-2 rounded-xl bg-amber-50 text-amber-600">
                  <Award className="w-4 h-4" />
                </div>
              </div>
              <div className="text-lg sm:text-xl font-black text-emerald-700 truncate">
                {kpis.mes_record
                  ? `${kpis.mes_record.nombre} - ${formatPesos(kpis.mes_record.facturacion)}`
                  : 'Sin registros — $0'}
              </div>
              <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                {kpis.mes_record
                  ? `${kpis.mes_record.cantidad} evento(s) comercial(es) en el mes`
                  : 'Sin reservas registradas en este período'}
              </div>
            </div>

            {/* KPI 4: Ticket Promedio */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Ticket Promedio / Evento
                </span>
                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="text-2xl font-black text-[#173B5E]">
                {formatPesos(kpis.ticket_promedio)}
              </div>
              <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                Base + Adicionales ({impactoAdicionales.porcentaje_adicionales}% en extras)
              </div>
            </div>
          </div>

          {kpis.cantidad_reservas === 0 && !loadingStats && (
            <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500 font-semibold">
              Sin reservas registradas en este período ({anioSeleccionado}). Seleccioná otro año o registrá una reserva comercial para ver la evolución mensual.
            </div>
          )}

          {/* 2. Gráfico Principal 1: Facturación Mensual (Barras Verticales) */}
          <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Facturación Mensual ($ por Mes — {anioSeleccionado})
                </h4>
                <p className="text-xs text-slate-500">
                  La barra en <span className="text-emerald-600 font-bold">verde esmeralda</span> destaca el mes récord de mayor facturación. Pasá el cursor para ver cobrado vs. pendiente.
                </p>
              </div>
            </div>

            <div className="w-full h-72 sm:h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mensual} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="corto" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tickFormatter={formatPesosCorto} tick={{ fontSize: 11, fill: '#475569' }} width={52} />
                  <Tooltip content={<TooltipFacturacion />} />
                  <Bar dataKey="facturacion_total" name="Facturación Total" radius={[8, 8, 0, 0]} maxBarSize={44}>
                    {mensual.map((entry) => {
                      const esRecord = kpis.mes_record && kpis.mes_record.mes === entry.mes && entry.facturacion_total > 0;
                      return (
                        <Cell
                          key={`bar-${entry.mes}`}
                          fill={esRecord ? '#10b981' : '#173B5E'}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 3. Gráfico Principal 2: Cantidad de Reservas por Mes (Estacionalidad + Comparativa Año Anterior) */}
          <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Cantidad de Reservas por Mes (Estacionalidad)
                </h4>
                <p className="text-xs text-slate-500">
                  Identificá meses de alta demanda y meses flojos para planificar promociones.
                </p>
              </div>

              <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={compararAnterior}
                  onChange={(e) => setCompararAnterior(e.target.checked)}
                  className="rounded text-[#173B5E]"
                />
                <span>Comparar con año anterior ({anioSeleccionado - 1})</span>
              </label>
            </div>

            <div className="w-full h-64 sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={mensual} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="corto" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} width={32} />
                  <Tooltip
                    formatter={(val, name) => [`${val} evento(s)`, name]}
                    labelFormatter={(label) => `Mes: ${label}`}
                    contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="cantidad_reservas"
                    name={`Reservas ${anioSeleccionado}`}
                    stroke="#173B5E"
                    strokeWidth={3}
                    dot={{ r: 4, fill: '#173B5E' }}
                    activeDot={{ r: 6 }}
                  />
                  {compararAnterior && (
                    <Line
                      type="monotone"
                      dataKey="cantidad_anio_anterior"
                      name={`Reservas ${anioSeleccionado - 1}`}
                      stroke="#94a3b8"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={{ r: 3, fill: '#94a3b8' }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 4. Gráficos Secundarios: Distribución por Turno e Impacto de Adicionales */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Turnos más elegidos (Dona) */}
            <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs flex flex-col">
              <div className="mb-3">
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                  <PieChartIcon className="w-4 h-4 text-[#173B5E]" />
                  <span>Turnos Más Elegidos ({anioSeleccionado})</span>
                </h4>
                <p className="text-xs text-slate-500">
                  Participación porcentual de Mañana, Tarde, Noche y Jornada Completa.
                </p>
              </div>

              {porTurnoConDatos.length === 0 ? (
                <div className="flex-1 min-h-[220px] flex items-center justify-center text-xs text-slate-400 italic bg-slate-50 rounded-xl">
                  Sin reservas registradas en este período
                </div>
              ) : (
                <div className="w-full h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={porTurnoConDatos}
                        dataKey="cantidad"
                        nameKey="nombre"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {porTurnoConDatos.map((entry, idx) => (
                          <Cell key={`turno-${entry.turno_id}`} fill={COLORES_TURNOS[idx % COLORES_TURNOS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val, name, props) => [
                          `${val} reservas (${props.payload.porcentaje}%) • ${formatPesos(props.payload.facturacion)}`,
                          name
                        ]}
                        contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                {porTurno.map((t, idx) => (
                  <div key={t.turno_id} className="p-2 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <span className="font-semibold text-slate-700 truncate pr-2 flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: COLORES_TURNOS[idx % COLORES_TURNOS.length] }}
                      />
                      {t.nombre}
                    </span>
                    <span className="font-extrabold text-slate-900 shrink-0">{t.porcentaje}%</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Impacto de Adicionales (Barras Horizontales) */}
            <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs flex flex-col">
              <div className="mb-3">
                <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Rentabilidad e Impacto de Adicionales
                </h4>
                <p className="text-xs text-slate-500">
                  Comparativa entre la tarifa base del quincho y lo recaudado por sillas y tablones extra.
                </p>
              </div>

              {kpis.facturacion_total === 0 ? (
                <div className="flex-1 min-h-[220px] flex items-center justify-center text-xs text-slate-400 italic bg-slate-50 rounded-xl">
                  Sin reservas registradas en este período
                </div>
              ) : (
                <div className="w-full h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={datosImpactoAdicionales}
                      layout="vertical"
                      margin={{ top: 5, right: 20, left: 10, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis type="number" tickFormatter={formatPesosCorto} tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis type="category" dataKey="nombre" tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }} width={125} />
                      <Tooltip
                        formatter={(val) => [formatPesos(val), 'Ingresos']}
                        contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                      />
                      <Bar dataKey="monto" radius={[0, 8, 8, 0]} barSize={26}>
                        {datosImpactoAdicionales.map((item, idx) => (
                          <Cell key={`imp-${idx}`} fill={item.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-500 block">Base Quincho</span>
                  <span className="font-extrabold text-[#173B5E] text-xs">{formatPesos(impactoAdicionales.ingresos_base)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200">
                  <span className="text-sky-700 block">Sillas Extra</span>
                  <span className="font-extrabold text-sky-900 text-xs">{formatPesos(impactoAdicionales.ingresos_sillas)}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <span className="text-emerald-700 block">Tablones Extra</span>
                  <span className="font-extrabold text-emerald-900 text-xs">{formatPesos(impactoAdicionales.ingresos_tablones)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* SUB-VISTA 2: SEGUIMIENTO DETALLADO DE EVENTOS Y RECHAZOS */
        <div className="space-y-5">
          {/* Encabezado y Botón PDF */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              <div className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5 mb-0.5">
                <FileBarChart2 className="w-4 h-4 text-brand-500" />
                Reportes y Seguimiento de Eventos
              </div>
              <span>Controlá eventos realizados, en curso, pendientes y rechazados con sus motivos, y exportalos a PDF.</span>
            </div>

            <button
              type="button"
              onClick={handleDescargarPdfSeguimiento}
              disabled={descargandoPdfRep}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 shrink-0 shadow-xs"
            >
              <Download className="w-4 h-4 text-sky-400" />
              {descargandoPdfRep ? 'Generando PDF...' : 'Descargar Reporte en PDF'}
            </button>
          </div>

          {/* Tarjetas KPI de Seguimiento */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Eventos</span>
              <span className="text-2xl font-black text-slate-900">{resumen.total}</span>
            </div>
            <div className="bg-sky-50/70 p-3.5 rounded-2xl border border-sky-200">
              <span className="text-[10px] font-bold uppercase text-sky-700 flex items-center gap-1">
                <Clock className="w-3 h-3" /> En Curso / Activos
              </span>
              <span className="text-2xl font-black text-sky-900">{resumen.en_curso}</span>
            </div>
            <div className="bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200">
              <span className="text-[10px] font-bold uppercase text-amber-700 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Pendientes Seña
              </span>
              <span className="text-2xl font-black text-amber-900">{resumen.pendientes}</span>
            </div>
            <div className="bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-200">
              <span className="text-[10px] font-bold uppercase text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Realizados
              </span>
              <span className="text-2xl font-black text-emerald-900">{resumen.realizados}</span>
            </div>
            <div className="bg-rose-50/70 p-3.5 rounded-2xl border border-rose-200">
              <span className="text-[10px] font-bold uppercase text-rose-700 flex items-center gap-1">
                <XCircle className="w-3 h-3" /> Rechazados
              </span>
              <span className="text-2xl font-black text-rose-900">{resumen.rechazados}</span>
            </div>
          </div>

          {/* Filtros de Seguimiento */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-wrap items-end gap-3 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'TODOS', label: 'Todos' },
                { id: 'EN_CURSO', label: 'En Curso' },
                { id: 'PENDIENTES', label: 'Pendientes' },
                { id: 'REALIZADOS', label: 'Realizados' },
                { id: 'RECHAZADOS', label: 'Rechazados / Cancelados' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoria(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                    categoria === tab.id
                      ? 'bg-brand-500 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <div>
                <label className="text-[10px] font-bold text-slate-500 block">Desde</label>
                <input
                  type="date"
                  value={desde}
                  onChange={(e) => setDesde(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500 block">Hasta</label>
                <input
                  type="date"
                  value={hasta}
                  onChange={(e) => setHasta(e.target.value)}
                  className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              {(desde || hasta) && (
                <button
                  type="button"
                  onClick={() => { setDesde(''); setHasta(''); }}
                  className="mt-3 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold"
                >
                  Limpiar fechas
                </button>
              )}
            </div>
          </div>

          {/* Tabla de Seguimiento */}
          <div className="overflow-x-auto border border-slate-200 rounded-2xl bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="p-3">Código</th>
                  <th className="p-3">Cliente / Evento</th>
                  <th className="p-3">Fecha y Turno</th>
                  <th className="p-3">Estado</th>
                  <th className="p-3">Motivo de Rechazo / Seguimiento</th>
                  <th className="p-3 text-right">Total / Seña</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingRep ? (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-slate-400">Cargando seguimiento...</td>
                  </tr>
                ) : reservas.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-slate-400">
                      No se encontraron eventos para los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  reservas.map(r => {
                    const esRechazado = r.estado === 'RECHAZADA' || r.estado === 'CANCELADA';
                    const esRealizado = r.estado === 'FINALIZADA';
                    return (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="p-3 font-mono font-bold text-brand-600 whitespace-nowrap">
                          {r.codigo_reserva}
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{r.cliente_nombre}</div>
                          <div className="text-[11px] text-slate-500">{r.tipo_evento}</div>
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-800 flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {String(r.fecha_evento || '').slice(0, 10)}
                          </div>
                          <div className="text-[11px] text-slate-500">{r.turno_nombre}</div>
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black inline-block ${
                            esRechazado
                              ? 'bg-rose-100 text-rose-800 border border-rose-200'
                              : esRealizado
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : r.estado === 'PENDIENTE' || r.estado === 'PENDIENTE_SENA'
                              ? 'bg-amber-100 text-amber-800 border border-amber-200'
                              : 'bg-sky-100 text-sky-800 border border-sky-200'
                          }`}>
                            {r.estado === 'FINALIZADA' ? 'REALIZADO' : r.estado}
                          </span>
                        </td>
                        <td className="p-3 max-w-xs">
                          {r.motivo_rechazo ? (
                            <span className="text-rose-700 font-semibold text-[11px] block">
                              Motivo: {r.motivo_rechazo}
                            </span>
                          ) : (
                            <span className="text-slate-500 text-[11px]">
                              {r.observaciones || 'Sin observaciones'}
                            </span>
                          )}
                          {r.fecha_limite_sena && (r.estado === 'PENDIENTE' || r.estado === 'PENDIENTE_SENA') && (
                            <span className="text-[10px] text-amber-700 font-bold block mt-0.5">
                              Límite seña: {String(r.fecha_limite_sena).slice(0, 10)}
                            </span>
                          )}
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          <div className="font-bold text-slate-900">
                            ${Number(r.total_general || 0).toLocaleString('es-AR')}
                          </div>
                          <div className="text-[10px] text-emerald-600 font-semibold">
                            Seña: ${Number(r.monto_sena || 0).toLocaleString('es-AR')}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
