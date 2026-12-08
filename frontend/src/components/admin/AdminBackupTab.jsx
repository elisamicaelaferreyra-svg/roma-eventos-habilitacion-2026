import React, { useState, useEffect } from 'react';
import { Database, Download, Upload, ShieldAlert, RefreshCw, Table2 } from 'lucide-react';
import { api } from '../../services/api';

export default function AdminBackupTab({ onMensaje, onRestaurado }) {
  const [modoBd, setModoBd] = useState('');
  const [tablas, setTablas] = useState([]);
  const [tablaSeleccionada, setTablaSeleccionada] = useState('TODAS');
  const [cargando, setCargando] = useState(false);
  const [restaurando, setRestaurando] = useState(false);

  const cargarInfoTablas = async () => {
    setCargando(true);
    try {
      const res = await api.getBackupTablas();
      if (res.success) {
        setModoBd(res.modo_bd);
        setTablas(res.tablas || []);
      }
    } catch {
      onMensaje({ tipo: 'error', texto: 'Error al consultar las tablas de la base de datos.' });
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarInfoTablas();
  }, []);

  const handleDescargar = async (formato) => {
    try {
      await api.descargarBackup(formato, tablaSeleccionada);
      onMensaje({
        tipo: 'exito',
        texto: `Backup (${tablaSeleccionada}) descargado correctamente en formato .${formato.toUpperCase()}.`
      });
    } catch {
      onMensaje({ tipo: 'error', texto: 'No se pudo descargar el archivo de backup.' });
    }
  };

  const handleSubirRestauracion = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!window.confirm(`¿Restaurar la base de datos desde el archivo "${file.name}"?\n\nEsto recuperará los registros guardados en el archivo de respaldo.`)) {
      return;
    }

    setRestaurando(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await api.restaurarBackup(parsed);
      if (res.success) {
        onMensaje({ tipo: 'exito', texto: res.message });
        await cargarInfoTablas();
        if (onRestaurado) onRestaurado();
      } else {
        onMensaje({ tipo: 'error', texto: res.message || 'No se pudo restaurar el backup.' });
      }
    } catch {
      onMensaje({ tipo: 'error', texto: 'Archivo inválido. Asegurate de seleccionar un backup .JSON generado por RomaEventos.' });
    } finally {
      setRestaurando(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="text-xs text-slate-600">
          <div className="font-extrabold text-slate-800 text-sm flex items-center gap-1.5 mb-0.5">
            <Database className="w-4 h-4 text-brand-500" />
            Backup y Recuperación de Base de Datos ({modoBd || 'PostgreSQL / Memoria'})
          </div>
          <span>Generá copias de seguridad de todas tus tablas o de una tabla puntual ante roturas de BD o incidentes de seguridad.</span>
        </div>

        <button
          type="button"
          onClick={cargarInfoTablas}
          className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${cargando ? 'animate-spin' : ''}`} />
          Actualizar Conteo
        </button>
      </div>

      {/* Exportación de Backup (.SQL / .JSON) */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-2">
          <Download className="w-4 h-4 text-emerald-600" />
          Exportar Copia de Seguridad (Backup)
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end text-xs">
          <div>
            <label className="block font-bold text-slate-600 mb-1">Qué querés respaldar</label>
            <select
              value={tablaSeleccionada}
              onChange={(e) => setTablaSeleccionada(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold"
            >
              <option value="TODAS">TODAS LAS TABLAS (Backup Completo)</option>
              {tablas.map(t => (
                <option key={t.tabla} value={t.tabla}>
                  Solo tabla: {t.tabla} ({t.registros} reg.)
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => handleDescargar('sql')}
            className="py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center justify-center gap-2 shadow-xs"
          >
            <Download className="w-4 h-4 text-sky-400" />
            Descargar Backup SQL (.sql)
          </button>

          <button
            type="button"
            onClick={() => handleDescargar('json')}
            className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-2 shadow-xs"
          >
            <Download className="w-4 h-4 text-white" />
            Descargar Backup JSON (.json)
          </button>
        </div>

        <p className="text-[11px] text-slate-500">
          • El formato <strong>.SQL</strong> genera sentencias <code>INSERT INTO ...</code> compatibles directamente con PostgreSQL / pgAdmin 4.  
          • El formato <strong>.JSON</strong> permite además restaurar los datos directamente desde este panel.
        </p>
      </div>

      {/* Restauración desde Backup JSON */}
      <div className="bg-amber-50/60 p-5 rounded-2xl border border-amber-200 space-y-3 text-xs">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="font-extrabold text-amber-950 text-sm">Restaurar Base de Datos desde Archivo</h4>
            <p className="text-amber-900/80 mt-0.5">
              En caso de pérdida de datos, rotura o hackeo, subí un archivo <strong>.json</strong> descargado previamente para recuperar las tablas del sistema.
            </p>
          </div>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer shadow-xs transition-all">
          <Upload className="w-4 h-4" />
          <span>{restaurando ? 'Restaurando...' : 'Seleccionar Backup .JSON y Restaurar'}</span>
          <input
            type="file"
            accept=".json,application/json"
            disabled={restaurando}
            onChange={handleSubirRestauracion}
            className="hidden"
          />
        </label>
      </div>

      {/* Estado de Tablas Actuales */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 bg-slate-100 border-b border-slate-200 text-xs font-extrabold text-slate-700 flex items-center gap-2">
          <Table2 className="w-4 h-4 text-brand-500" />
          Tablas Relacionales Monitoreadas ({tablas.length})
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 p-4 text-xs">
          {tablas.map(t => (
            <div key={t.tabla} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
              <span className="font-mono font-bold text-slate-800 text-[11px] truncate" title={t.tabla}>
                {t.tabla}
              </span>
              <span className="text-brand-600 font-black text-sm mt-1">
                {t.registros} {t.registros === 1 ? 'reg.' : 'reg.'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
