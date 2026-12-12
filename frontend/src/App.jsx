import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import Amenities from './components/Amenities';
import Cotizador from './components/Cotizador';
import CalendarioDisponibilidad from './components/CalendarioDisponibilidad';
import ModalReserva from './components/ModalReserva';
import ConsultarReservaModal from './components/ConsultarReservaModal';
import AdminModal from './components/AdminModal';
import { api } from './services/api';
import { Phone, MapPin, ExternalLink, MessageCircle, ShieldCheck } from 'lucide-react';

const GOOGLE_MAPS_URL = 'https://www.google.com/maps/place//@-26.9759797,-65.0463226,739m/data=!3m1!1e3!4m6!1m5!3m4!2zMjbCsDU4JzMxLjciUyA2NcKwMDInNDEuMCJX!8m2!3d-26.9754829!4d-65.0447083?hl=es&entry=ttu&g_ep=EgoyMDI2MTIwMi4wIKXMDSoASAFQAw%3D%3D';
const WHATSAPP_DUENO_URL = 'https://api.whatsapp.com/send?phone=5493813156458';

// Datos por defecto (fallback inmediato si el backend aún no está iniciado)
const DEFAULT_TURNOS = [
  { id: 1, nombre: 'Turno Mañana', hora_inicio: '09:00:00', hora_fin: '14:00:00', precio_base: 45000, activo: true },
  { id: 2, nombre: 'Turno Tarde', hora_inicio: '15:00:00', hora_fin: '21:00:00', precio_base: 60000, activo: true },
  { id: 3, nombre: 'Turno Noche', hora_inicio: '21:30:00', hora_fin: '05:00:00', precio_base: 85000, activo: true },
  { id: 4, nombre: 'Jornada Completa', hora_inicio: '10:00:00', hora_fin: '02:00:00', precio_base: 140000, activo: true }
];

const DEFAULT_PRODUCTOS = [
  { id: 1, nombre: 'Sillas Plásticas Reforzadas (extra sobre las 100 incluidas)', precio_unitario: 450, stock_total: 100, activo: true },
  { id: 2, nombre: 'Tablones de Madera (extra sobre los 5 incluidos)', precio_unitario: 3800, stock_total: 15, activo: true }
];

// Clave local de respaldo por si el backend está temporalmente offline
const FOTOS_CACHE_KEY = 'romaeventos_fotos_cache';

// Únicamente fotos reales del predio (el dueño puede agregar más desde Acceso Admin -> Fotos)
const DEFAULT_FOTOS = [
  {
    id: 1,
    titulo: 'Predio RomaEventos • Quincho, Pileta y Parque',
    etiqueta: 'Quincho',
    descripcion: 'Instalaciones exclusivas listas para tu evento con pileta, asador, cancha y amplio estacionamiento.',
    imagen_url: '/quincho.jpg',
    orden: 1,
    activo: true
  }
];

function cargarFotosIniciales() {
  try {
    const guardado = localStorage.getItem(FOTOS_CACHE_KEY);
    if (guardado) {
      const parsed = JSON.parse(guardado);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignorar error de localStorage
  }
  return DEFAULT_FOTOS;
}

export default function App() {
  const navigate = useNavigate();
  const [turnos, setTurnos] = useState(DEFAULT_TURNOS);
  const [productos, setProductos] = useState(DEFAULT_PRODUCTOS);
  const [fotos, setFotos] = useState(cargarFotosIniciales);
  const [refreshCalKey, setRefreshCalKey] = useState(0);

  // Modales públicos
  const [mostrarBuscarReserva, setMostrarBuscarReserva] = useState(false);
  const [cotizacionParaReserva, setCotizacionParaReserva] = useState(null);

  const guardarCacheFotos = (lista) => {
    try {
      if (Array.isArray(lista) && lista.length > 0) {
        localStorage.setItem(FOTOS_CACHE_KEY, JSON.stringify(lista));
      }
    } catch {
      // Ignorar si supera cuota de localStorage
    }
  };

  const recargarDatos = async () => {
    setRefreshCalKey(prev => prev + 1);
    try {
      const [resTurnos, resProductos, resFotos] = await Promise.all([
        api.getTurnos(),
        api.getProductos(),
        api.getFotos()
      ]);
      if (resTurnos.success && resTurnos.data?.length > 0) {
        setTurnos(resTurnos.data);
      }
      if (resProductos.success && resProductos.data?.length > 0) {
        setProductos(resProductos.data);
      }
      if (resFotos.success && Array.isArray(resFotos.data)) {
        if (resFotos.data.length > 0) {
          setFotos(resFotos.data);
          guardarCacheFotos(resFotos.data);
        }
      } else if (!resFotos.success) {
        console.error('Error al cargar fotos del carrusel desde PostgreSQL:', resFotos.message);
      }
    } catch {
      console.warn('API no disponible temporalmente, conservando datos locales cargados.');
    }
  };

  useEffect(() => {
    recargarDatos();
  }, []);

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleSeleccionarFechaTurnoDesdeCalendario = (fechaStr, turno) => {
    scrollToSection('cotizador');
    setCotizacionParaReserva({
      fecha_evento: fechaStr,
      turno,
      adicionales: [],
      total_quincho: parseFloat(turno.precio_base),
      total_adicionales: 0,
      total_general: parseFloat(turno.precio_base),
      monto_sena_sugerido: Math.round(parseFloat(turno.precio_base) * 0.30)
    });
  };

  const vistaPublica = (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-800 selection:bg-[#173B5E] selection:text-white">
      {/* Header minimalista y sticky (sin botones de admin) */}
      <Navbar onScrollTo={scrollToSection} />

      <main className="flex-1">
        {/* Hero enfocado + Carrusel de Fotos Reales integrado */}
        <Hero onScrollTo={scrollToSection} fotos={fotos} />

        {/* Grilla compacta: Todo incluido en tu reserva */}
        <Amenities />

        {/* Presupuestador en Vivo con Sticky Bottom Bar en móvil */}
        <Cotizador
          turnos={turnos}
          productos={productos}
          onIniciarReserva={(datos) => setCotizacionParaReserva(datos)}
        />

        {/* Calendario de Disponibilidad */}
        <CalendarioDisponibilidad
          turnos={turnos}
          refreshKey={refreshCalKey}
          onSeleccionarFechaTurno={handleSeleccionarFechaTurnoDesdeCalendario}
        />

        {/* Ubicación, WhatsApp Directo y Reglas Claras */}
        <section id="ubicacion" className="py-12 sm:py-16 bg-white border-t border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-xl mx-auto mb-8">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
                Ubicación y Condiciones
              </h2>
              <p className="text-sm text-slate-500">
                Llegá directo con Google Maps o consultá al dueño por WhatsApp.
              </p>
            </div>

            <div className="bg-[#F8FAFC] rounded-2xl border border-slate-200 overflow-hidden shadow-xs grid grid-cols-1 lg:grid-cols-12">
              {/* Mapa Embebido */}
              <div className="lg:col-span-7 h-64 sm:h-80 lg:h-auto min-h-[280px] bg-slate-200">
                <iframe
                  title="Ubicación RomaEventos en Google Maps"
                  src="https://maps.google.com/maps?q=-26.9754829,-65.0447083&t=k&z=16&output=embed"
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>

              {/* Info + Acciones + Condiciones */}
              <div className="lg:col-span-5 p-5 sm:p-7 flex flex-col justify-between gap-5">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-base font-extrabold text-[#173B5E]">
                      Predio RomaEventos • Tucumán
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Coordenadas GPS: 26°58&apos;31.7&quot;S 65°02&apos;41.0&quot;W
                    </p>
                  </div>

                  {/* Condiciones de Reserva */}
                  <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2 text-xs text-slate-600">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#173B5E]" />
                      <span>Condiciones de Reserva</span>
                    </div>
                    <p>• <strong>Seña (30%):</strong> se abona en efectivo al dueño para confirmar y bloquear la fecha.</p>
                    <p>• <strong>Cancelaciones:</strong> con un mínimo de 3 días (72 hs) de anticipación.</p>
                    <p>• <strong>Garantía y horarios:</strong> depósito reembolsable al ingresar y cumplimiento del turno pactado.</p>
                  </div>
                </div>

                {/* Botones directos: Google Maps + WhatsApp */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                  <a
                    href={GOOGLE_MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-2xl bg-[#173B5E] hover:bg-[#122f4b] text-white font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition-all"
                  >
                    <MapPin className="w-4 h-4" />
                    <span>Abrir en Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                  </a>

                  <a
                    href={WHATSAPP_DUENO_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-2 transition-all"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Dueño (+54 9 381 315-6458)</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer compacto */}
      <footer className="bg-[#173B5E] text-sky-100/80 py-8 text-xs pb-20 lg:pb-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/logofinal.png"
              alt="Logo RomaEventos"
              className="w-8 h-8 rounded-full object-cover border border-white/20"
            />
            <span>© 2026 <strong>RomaEventos</strong> • Habilitación Profesional UTN-FRT (Elisa Micaela Ferreyra)</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setMostrarBuscarReserva(true)}
              className="hover:text-white underline transition-colors"
            >
              Consultar mi reserva
            </button>
          </div>
        </div>
      </footer>

      {/* Modal de Reserva */}
      {cotizacionParaReserva && (
        <ModalReserva
          datosCotizacion={cotizacionParaReserva}
          onClose={() => setCotizacionParaReserva(null)}
          onReservaConfirmada={() => {
            setRefreshCalKey(prev => prev + 1);
          }}
        />
      )}

      {/* Modal Buscar Reserva por Código */}
      {mostrarBuscarReserva && (
        <ConsultarReservaModal
          onClose={() => setMostrarBuscarReserva(false)}
        />
      )}
    </div>
  );

  return (
    <Routes>
      <Route path="/" element={vistaPublica} />
      <Route
        path="/admin"
        element={
          <AdminModal
            isPage
            onClose={() => navigate('/')}
            onDataUpdated={() => {
              recargarDatos();
            }}
          />
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
