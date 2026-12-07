import React, { useState } from 'react';
import { X, Search, Calendar, Clock, DollarSign, Download, AlertCircle, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';

export default function ConsultarReservaModal({ onClose }) {
  const [codigo, setCodigo] = useState('');
  const [loading, setLoading] = useState(false);
  const [reserva, setReserva] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleBuscar = async (e) => {
    e.preventDefault();
    if (!codigo.trim()) return;

    setLoading(true);
    setErrorMsg('');
    setReserva(null);

    try {
      const res = await api.getReservaPorCodigo(codigo.trim().toUpperCase());
      if (res.success && res.data) {
        setReserva(res.data);
      } else {
        setErrorMsg(res.message || 'No se encontró ninguna reserva con ese código.');
      }
    } catch (err) {
      setErrorMsg('Error al consultar el servidor.');
    } finally {
      setLoading(false);
    }
  };

  const handleDescargarPdf = async () => {
    if (!reserva) return;
    try {
      await api.descargarPdfReserva(reserva.id, reserva.codigo_reserva);
    } catch (err) {
      alert('Error al descargar el PDF.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-100 my-8 relative">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-xl font-extrabold text-slate-900 mb-1 flex items-center gap-2">
          <Search className="w-5 h-5 text-brand-500" />
          Consultar Estado de Reserva
        </h3>
        <p className="text-xs text-slate-500 mb-5">
          Ingresá el código alfanumérico que recibiste al momento de solicitar tu reserva (ej. RES-2026-1001).
        </p>

        <form onSubmit={handleBuscar} className="flex gap-2 mb-6">
          <input
            type="text"
            required
            placeholder="RES-2026-XXXX"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.toUpperCase())}
            className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold tracking-wider uppercase focus:ring-2 focus:ring-brand-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-sm transition-all"
          >
            {loading ? 'Buscando...' : 'Consultar'}
          </button>
        </form>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2 mb-4">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {reserva && (
          <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-4">
            {/* Estado Badge */}
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500">Estado de Reserva:</span>
              <span className={`text-xs font-black px-3 py-1 rounded-full ${
                (reserva.estado === 'OCUPADO' || reserva.estado === 'RESERVADO' || reserva.estado === 'CONFIRMADA')
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : (reserva.estado === 'PENDIENTE' || reserva.estado === 'PENDIENTE_SENA')
                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                  : 'bg-rose-100 text-rose-800'
              }`}>
                {reserva.estado === 'OCUPADO'
                  ? 'OCUPADO (Fecha Confirmada y Bloqueada)'
                  : (reserva.estado === 'RESERVADO' || reserva.estado === 'CONFIRMADA')
                  ? 'RESERVADO (Seña Recibida)'
                  : (reserva.estado === 'PENDIENTE' || reserva.estado === 'PENDIENTE_SENA')
                  ? 'PENDIENTE (Esperando Seña en Efectivo)'
                  : reserva.estado}
              </span>
            </div>

            {(reserva.estado === 'PENDIENTE' || reserva.estado === 'PENDIENTE_SENA') && (
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
                ⚠️ <strong>Nota:</strong> Tu reserva quedará definitivamente en estado <strong>OCUPADO / RESERVADO</strong> una vez que el dueño de RomaEventos reciba el pago de la seña en <strong>EFECTIVO</strong> y lo actualice en el sistema.
              </div>
            )}

            {/* Datos */}
            <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-slate-200">
              <div>
                <span className="text-slate-500 block">Titular:</span>
                <span className="font-bold text-slate-800">{reserva.cliente_nombre}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Tipo de Evento:</span>
                <span className="font-bold text-slate-800">{reserva.tipo_evento}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Fecha:</span>
                <span className="font-bold text-slate-800">{reserva.fecha_evento?.slice(0, 10)}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Turno:</span>
                <span className="font-bold text-slate-800">{reserva.turno_nombre}</span>
              </div>
            </div>

            {/* Montos */}
            <div className="pt-3 border-t border-slate-200 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-600">Total General:</span>
                <span className="font-bold text-slate-900">${parseFloat(reserva.total_general).toLocaleString('es-AR')}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Seña registrada:</span>
                <span className="font-bold">${parseFloat(reserva.monto_sena || 0).toLocaleString('es-AR')}</span>
              </div>
              <div className="flex justify-between text-rose-700 font-bold pt-1 border-t border-slate-200">
                <span>Saldo pendiente:</span>
                <span>
                  ${Math.max(0, parseFloat(reserva.total_general) - parseFloat(reserva.monto_sena || 0)).toLocaleString('es-AR')}
                </span>
              </div>
            </div>

            <button
              onClick={handleDescargarPdf}
              className="w-full mt-3 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all"
            >
              <Download className="w-4 h-4 text-sky-400" />
              Descargar Comprobante en PDF
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
