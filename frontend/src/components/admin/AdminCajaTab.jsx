import React, { useState, useEffect } from 'react';
import { Wallet, TrendingUp, TrendingDown, Plus, Trash2, Download, Filter, AlertCircle, CheckCircle2 } from 'lucide-react';
import { api } from '../../services/api';

const CATEGORIAS_CAJA = [
  { value: 'GASTO_ROTURA', label: 'Gasto por Rotura de Elementos', tipo: 'EGRESO' },
  { value: 'COMPRA_REPOSICION', label: 'Compra para Reposición (Sillas/Tablones/Etc.)', tipo: 'EGRESO' },
  { value: 'MANTENIMIENTO', label: 'Mantenimiento / Limpieza / Pileta', tipo: 'EGRESO' },
  { value: 'SENA_RESERVA', label: 'Seña de Reserva', tipo: 'INGRESO' },
  { value: 'SALDO_EVENTO', label: 'Saldo Final de Evento', tipo: 'INGRESO' },
  { value: 'DEPOSITO_GARANTIA', label: 'Retención Depósito de Garantía (Rotura)', tipo: 'INGRESO' },
  { value: 'OTRO', label: 'Otro Movimiento', tipo: 'AMBOS' }
];

export default function AdminCajaTab({ onMensaje, storageMode = '', onUnauthorized }) {
  const [movimientos, setMovimientos] = useState([]);
  const [resumen, setResumen] = useState({
    total_ingresos: 0,
    total_egresos: 0,
    saldo_neto: 0,
    total_roturas: 0,
    total_reposicion: 0
  });
  const [loading, setLoading] = useState(false);
  const [cajaFeedback, setCajaFeedback] = useState(null);

  // Filtros
  const [periodo, setPeriodo] = useState('TODO'); // HOY, SEMANA, MES, TODO
  const [tipoFiltro, setTipoFiltro] = useState('');
  const [categoriaFiltro, setCategoriaFiltro] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');

  // Formulario nuevo movimiento
  const [tipoNuevo, setTipoNuevo] = useState('EGRESO');
  const [categoriaNueva, setCategoriaNueva] = useState('GASTO_ROTURA');
  const [descripcionNueva, setDescripcionNueva] = useState('');
  const [montoNuevo, setMontoNuevo] = useState('');
  const [metodoNuevo, setMetodoNuevo] = useState('EFECTIVO');
  const [fechaNueva, setFechaNueva] = useState(new Date().toISOString().split('T')[0]);
  const [guardando, setGuardando] = useState(false);

  const aplicarPeriodoRapido = (p) => {
    setPeriodo(p);
    const hoy = new Date();
    const hoyStr = hoy.toISOString().split('T')[0];

    if (p === 'HOY') {
      setDesde(hoyStr);
      setHasta(hoyStr);
    } else if (p === 'SEMANA') {
      const hace7 = new Date(hoy);
      hace7.setDate(hoy.getDate() - 7);
      setDesde(hace7.toISOString().split('T')[0]);
      setHasta(hoyStr);
    } else if (p === 'MES') {
      const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      setDesde(inicioMes.toISOString().split('T')[0]);
      setHasta(hoyStr);
    } else {
      setDesde('');
      setHasta('');
    }
  };

  const notificar = (payload) => {
    setCajaFeedback(payload);
    if (onMensaje) onMensaje(payload);
  };

  const cargarCaja = async () => {
    setLoading(true);
    try {
      const res = await api.getCaja({
        tipo: tipoFiltro,
        categoria: categoriaFiltro,
        desde,
        hasta
      });
      if (res.success && res.data) {
        setMovimientos(res.data.movimientos || []);
        setResumen(res.data.resumen || {});
      } else {
        if (res.status === 401 && onUnauthorized) {
          onUnauthorized();
        }
        notificar({
          tipo: 'error',
          texto: res.message || 'No se pudieron consultar los movimientos de caja en el servidor.'
        });
      }
    } catch {
      notificar({
        tipo: 'error',
        texto: 'Error de conexión al consultar los movimientos de caja.'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarCaja();
  }, [tipoFiltro, categoriaFiltro, desde, hasta]);

  const handleTipoNuevoChange = (nuevoTipo) => {
    setTipoNuevo(nuevoTipo);
    if (nuevoTipo === 'EGRESO') {
      setCategoriaNueva('GASTO_ROTURA');
    } else {
      setCategoriaNueva('SALDO_EVENTO');
    }
  };

  const handleCrearMovimiento = async (e) => {
    e.preventDefault();
    const montoNum = parseFloat(montoNuevo);
    if (!descripcionNueva.trim() || isNaN(montoNum) || montoNum <= 0) {
      notificar({ tipo: 'error', texto: 'Completá descripción y un monto mayor a 0.' });
      return;
    }
    setGuardando(true);
    setCajaFeedback(null);
    try {
      const res = await api.crearMovimientoCaja({
        tipo: tipoNuevo,
        categoria: categoriaNueva,
        descripcion: descripcionNueva.trim(),
        monto: montoNum,
        metodo_pago: metodoNuevo,
        fecha_movimiento: fechaNueva
      });
      if (res.success) {
        notificar({
          tipo: 'exito',
          texto: res.message || 'Movimiento guardado en base de datos correctamente.'
        });
        setDescripcionNueva('');
        setMontoNuevo('');
        await cargarCaja();
      } else {
        if (res.status === 401 && onUnauthorized) {
          onUnauthorized();
        }
        notificar({
          tipo: 'error',
          texto: res.message || 'El servidor rechazó el guardado del movimiento en caja.'
        });
      }
    } catch {
      notificar({ tipo: 'error', texto: 'Error de conexión al registrar el movimiento en caja.' });
    } finally {
      setGuardando(false);
    }
  };

  const handleEliminar = async (id) => {
    if (!window.confirm('¿Eliminar este movimiento de caja?')) return;
    try {
      const res = await api.eliminarMovimientoCaja(id);
      if (res.success) {
        notificar({ tipo: 'exito', texto: res.message || 'Movimiento eliminado de caja.' });
        await cargarCaja();
      } else {
        if (res.status === 401 && onUnauthorized) {
          onUnauthorized();
        }
        notificar({
          tipo: 'error',
          texto: res.message || 'No se pudo eliminar el movimiento en la base de datos.'
        });
      }
    } catch {
      notificar({ tipo: 'error', texto: 'Error de conexión al eliminar movimiento.' });
    }
  };

  const handleDescargarPdf = async () => {
    try {
      await api.descargarPdfCaja({ tipo: tipoFiltro, categoria: categoriaFiltro, desde, hasta });
      onMensaje({ tipo: 'exito', texto: 'Resumen de Caja descargado en PDF.' });
    } catch {
      onMensaje({ tipo: 'error', texto: 'Error al generar el PDF de Caja.' });
    }
  };

  const labelCategoria = (val) => {
    const found = CATEGORIAS_CAJA.find(c => c.value === val);
    return found ? found.label : val;
  };

  return (
    <div className="space-y-5">
      {/* Header + Botón PDF */}
      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-slate-600">
          <div className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5 mb-0.5">
            <Wallet className="w-4 h-4 text-emerald-600" />
            Administración de Caja (Ingresos, Roturas y Reposiciones)
          </div>
          <span>Visualizá lo cobrado por señas/saldos y registrá gastos por rotura de elementos o compras para reposición.</span>
        </div>

        <button
          type="button"
          onClick={handleDescargarPdf}
          className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-2 shrink-0 shadow-xs"
        >
          <Download className="w-4 h-4 text-emerald-400" />
          Exportar Caja en PDF
        </button>
      </div>

      {storageMode === 'json-file' && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2 font-semibold">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            PostgreSQL no está conectado en este servidor (modo JSON efímero). Si estás en Render, configurá <code className="font-mono bg-amber-100 px-1 rounded">DATABASE_URL</code> en Environment para que los gastos no se pierdan al reiniciar.
          </span>
        </div>
      )}

      {cajaFeedback && (
        <div className={`p-3 rounded-xl flex items-center gap-2 text-xs font-semibold ${
          cajaFeedback.tipo === 'exito'
            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            : 'bg-rose-50 text-rose-800 border border-rose-200'
        }`}>
          {cajaFeedback.tipo === 'exito' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{cajaFeedback.texto}</span>
        </div>
      )}

      {/* Tarjetas de Totales */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-emerald-50/80 p-4 rounded-2xl border border-emerald-200">
          <div className="flex items-center justify-between text-emerald-800 text-xs font-bold mb-1">
            <span>Total Cobrado (Ingresos)</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <span className="text-2xl font-black text-emerald-900">
            ${Number(resumen.total_ingresos || 0).toLocaleString('es-AR')}
          </span>
        </div>

        <div className="bg-rose-50/80 p-4 rounded-2xl border border-rose-200">
          <div className="flex items-center justify-between text-rose-800 text-xs font-bold mb-1">
            <span>Total Gastos / Egresos</span>
            <TrendingDown className="w-4 h-4 text-rose-600" />
          </div>
          <span className="text-2xl font-black text-rose-900">
            ${Number(resumen.total_egresos || 0).toLocaleString('es-AR')}
          </span>
          <div className="text-[10px] text-rose-700 mt-1">
            Roturas: ${Number(resumen.total_roturas || 0).toLocaleString('es-AR')} | Reposición: ${Number(resumen.total_reposicion || 0).toLocaleString('es-AR')}
          </div>
        </div>

        <div className="bg-brand-50/80 p-4 rounded-2xl border border-brand-200">
          <div className="flex items-center justify-between text-brand-800 text-xs font-bold mb-1">
            <span>Saldo Neto en Caja</span>
            <Wallet className="w-4 h-4 text-brand-600" />
          </div>
          <span className={`text-2xl font-black ${Number(resumen.saldo_neto || 0) >= 0 ? 'text-brand-900' : 'text-rose-700'}`}>
            ${Number(resumen.saldo_neto || 0).toLocaleString('es-AR')}
          </span>
        </div>
      </div>

      {/* Formulario Cargar Ingreso o Gasto */}
      <form onSubmit={handleCrearMovimiento} className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3 text-xs">
        <h4 className="font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
          <Plus className="w-4 h-4 text-brand-500" />
          Registrar Nuevo Movimiento en Caja
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block font-bold text-slate-600 mb-1">Tipo *</label>
            <select
              value={tipoNuevo}
              onChange={(e) => handleTipoNuevoChange(e.target.value)}
              className={`w-full px-3 py-2 rounded-lg border font-bold ${
                tipoNuevo === 'EGRESO' ? 'border-rose-300 bg-rose-50/50 text-rose-700' : 'border-emerald-300 bg-emerald-50/50 text-emerald-700'
              }`}
            >
              <option value="EGRESO">EGRESO (Gasto / Rotura / Reposición)</option>
              <option value="INGRESO">INGRESO (Cobro / Saldo / Garantía)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-600 mb-1">Categoría *</label>
            <select
              value={categoriaNueva}
              onChange={(e) => setCategoriaNueva(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
            >
              {CATEGORIAS_CAJA.filter(c => c.tipo === 'AMBOS' || c.tipo === tipoNuevo).map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-600 mb-1">Fecha *</label>
            <input
              type="date"
              required
              value={fechaNueva}
              onChange={(e) => setFechaNueva(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-600 mb-1">Descripción / Detalle *</label>
            <input
              type="text"
              required
              placeholder={tipoNuevo === 'EGRESO' ? 'Ej. Compra 5 sillas nuevas / Reparación rotura...' : 'Ej. Cobro saldo final evento...'}
              value={descripcionNueva}
              onChange={(e) => setDescripcionNueva(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-600 mb-1">Monto ($) *</label>
            <input
              type="number"
              required
              min="1"
              step="any"
              placeholder="Ej. 15000"
              value={montoNuevo}
              onChange={(e) => setMontoNuevo(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-600 mb-1">Método</label>
            <select
              value={metodoNuevo}
              onChange={(e) => setMetodoNuevo(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
            >
              <option value="EFECTIVO">Efectivo</option>
              <option value="TRANSFERENCIA">Transferencia</option>
              <option value="MERCADO_PAGO">Mercado Pago</option>
              <option value="OTRO">Otro</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={guardando}
          className="px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white font-bold text-xs shadow-xs inline-flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          {guardando ? 'Registrando...' : 'Guardar Movimiento en Caja'}
        </button>
      </form>

      {/* Filtros de Período, Tipo y Categoría */}
      <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-500 mr-1" />
            {[
              { id: 'HOY', label: 'Hoy' },
              { id: 'SEMANA', label: 'Últimos 7 días (Semana)' },
              { id: 'MES', label: 'Este Mes' },
              { id: 'TODO', label: 'Todo el Historial' }
            ].map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => aplicarPeriodoRapido(p.id)}
                className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                  periodo === p.id ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={tipoFiltro}
              onChange={(e) => setTipoFiltro(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
            >
              <option value="">Todos (Ingresos y Gastos)</option>
              <option value="INGRESO">Solo Ingresos</option>
              <option value="EGRESO">Solo Egresos / Gastos</option>
            </select>

            <select
              value={categoriaFiltro}
              onChange={(e) => setCategoriaFiltro(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
            >
              <option value="">Todas las categorías</option>
              {CATEGORIAS_CAJA.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-slate-500">Desde:</span>
            <input
              type="date"
              value={desde}
              onChange={(e) => { setPeriodo('PERSONALIZADO'); setDesde(e.target.value); }}
              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-slate-500">Hasta:</span>
            <input
              type="date"
              value={hasta}
              onChange={(e) => { setPeriodo('PERSONALIZADO'); setHasta(e.target.value); }}
              className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white"
            />
          </div>
        </div>
      </div>

      {/* Tabla de Movimientos */}
      <div className="overflow-x-auto border border-slate-200 rounded-2xl bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 text-slate-700 uppercase font-bold text-[10px] tracking-wider border-b border-slate-200">
            <tr>
              <th className="p-3">Fecha</th>
              <th className="p-3">Tipo</th>
              <th className="p-3">Categoría</th>
              <th className="p-3">Descripción</th>
              <th className="p-3">Método</th>
              <th className="p-3 text-right">Monto</th>
              <th className="p-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan="7" className="p-6 text-center text-slate-400">Cargando movimientos...</td>
              </tr>
            ) : movimientos.length === 0 ? (
              <tr>
                <td colSpan="7" className="p-6 text-center text-slate-400">
                  No hay movimientos registrados para este filtro.
                </td>
              </tr>
            ) : (
              movimientos.map(m => {
                const esIngreso = m.tipo === 'INGRESO';
                return (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="p-3 font-semibold text-slate-700 whitespace-nowrap">
                      {String(m.fecha_movimiento || '').slice(0, 10)}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        esIngreso ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}>
                        {m.tipo}
                      </span>
                    </td>
                    <td className="p-3 text-[11px] font-semibold text-slate-700">
                      {labelCategoria(m.categoria)}
                    </td>
                    <td className="p-3 text-slate-600">
                      {m.descripcion}
                      {m.codigo_reserva && (
                        <span className="ml-1.5 text-[10px] font-mono font-bold text-brand-600">({m.codigo_reserva})</span>
                      )}
                    </td>
                    <td className="p-3 text-[11px] text-slate-500">{m.metodo_pago}</td>
                    <td className={`p-3 text-right font-extrabold whitespace-nowrap ${esIngreso ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {esIngreso ? '+' : '-'}${Number(m.monto || 0).toLocaleString('es-AR')}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleEliminar(m.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                        title="Eliminar movimiento"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
