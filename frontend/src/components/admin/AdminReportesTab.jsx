import React, { useState, useEffect } from 'react';
import { FileBarChart2, Download, Calendar, AlertCircle, CheckCircle2, Clock, XCircle } from 'lucide-react';
import { api } from '../../services/api';

export default function AdminReportesTab({ onMensaje }) {
  const [categoria, setCategoria] = useState('TODOS');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [loading, setLoading] = useState(false);
  const [descargandoPdf, setDescargandoPdf] = useState(false);
  const [reporte, setReporte] = useState({
    resumen: { total: 0, en_curso: 0, pendientes: 0, realizados: 0, rechazados: 0, total_senas: 0, total_facturado: 0 },
    reservas: []
  });

  const cargarReporte = async () => {
    setLoading(true);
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
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarReporte();
  }, [categoria, desde, hasta]);

  const handleDescargarPdf = async () => {
    setDescargandoPdf(true);
    try {
      await api.descargarPdfReportes({ categoria, desde, hasta });
      onMensaje({ tipo: 'exito', texto: 'Reporte de eventos descargado en PDF correctamente.' });
    } catch {
      onMensaje({ tipo: 'error', texto: 'Error al generar el PDF del reporte.' });
    } finally {
      setDescargandoPdf(false);
    }
  };

  const { resumen, reservas } = reporte;

  return (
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
          onClick={handleDescargarPdf}
          disabled={descargandoPdf}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 shrink-0 shadow-xs"
        >
          <Download className="w-4 h-4 text-sky-400" />
          {descargandoPdf ? 'Generando PDF...' : 'Descargar Reporte en PDF'}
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
            {loading ? (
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
  );
}
