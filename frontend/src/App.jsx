import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import CarruselFotos from './components/CarruselFotos';
import Amenities from './components/Amenities';
import Cotizador from './components/Cotizador';
import CalendarioDisponibilidad from './components/CalendarioDisponibilidad';
import ModalReserva from './components/ModalReserva';
import ConsultarReservaModal from './components/ConsultarReservaModal';
import AdminModal from './components/AdminModal';
import { api } from './services/api';
import { Phone, Mail, MapPin, ExternalLink, Navigation } from 'lucide-react';

const GOOGLE_MAPS_URL = 'https://www.google.com/maps/place//@-26.9759797,-65.0463226,739m/data=!3m1!1e3!4m6!1m5!3m4!2zMjbCsDU4JzMxLjciUyA2NcKwMDInNDEuMCJX!8m2!3d-26.9754829!4d-65.0447083?hl=es&entry=ttu&g_ep=EgoyMDI2MTIwMi4wIKXMDSoASAFQAw%3D%3D';

// Datos por defecto (fallback inmediato si el backend aún no está iniciado)
const DEFAULT_TURNOS = [
  { id: 1, nombre: 'Turno Mañana', hora_inicio: '09:00:00', hora_fin: '14:00:00', precio_base: 45000, descripcion: 'Ideal para almuerzos familiares, peñas y cumpleaños infantiles. Acceso a pileta, asador c/ bacha, horno pizzero y cancha.', activo: true },
  { id: 2, nombre: 'Turno Tarde', hora_inicio: '15:00:00', hora_fin: '21:00:00', precio_base: 60000, descripcion: 'Tarde completa de pileta, merienda y actividades recreativas en la cancha de fútbol.', activo: true },
  { id: 3, nombre: 'Turno Noche', hora_inicio: '21:30:00', hora_fin: '05:00:00', precio_base: 85000, descripcion: 'Fiestas nocturnas, peñas y bailes sociales. Asador iluminado, horno pizzero y estacionamiento amplio.', activo: true },
  { id: 4, nombre: 'Jornada Completa', hora_inicio: '10:00:00', hora_fin: '02:00:00', precio_base: 140000, descripcion: 'Uso exclusivo durante todo el día y noche para grandes celebraciones.', activo: true }
];

const DEFAULT_PRODUCTOS = [
  { id: 1, nombre: 'Sillas Plásticas Reforzadas (extra sobre las 100 incluidas)', precio_unitario: 450, stock_total: 100, imagen_url: 'https://images.unsplash.com/photo-1503602642458-232111445657?w=200', activo: true },
  { id: 2, nombre: 'Tablones de Madera (extra sobre los 5 incluidos)', precio_unitario: 3800, stock_total: 15, imagen_url: 'https://images.unsplash.com/photo-1530018607912-eff2daa1bac4?w=200', activo: true }
];

const DEFAULT_FOTOS = [
  { id: 1, titulo: 'Predio Principal RomaEventos', descripcion: 'Vista integral del quincho, pileta, asador con bacha, horno pizzero y amplio terreno.', imagen_url: '/quincho.jpg', orden: 1, activo: true },
  { id: 2, titulo: 'Pileta de Uso Recreativo', descripcion: 'Pileta incluida en el alquiler para disfrutar en familia.', imagen_url: 'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?w=1200&auto=format&fit=crop&q=80', orden: 2, activo: true },
  { id: 3, titulo: 'Asador Techado con Bacha y Horno Pizzero', descripcion: 'Sector de asador con bacha de agua y horno pizzero incluido.', imagen_url: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=1200&auto=format&fit=crop&q=80', orden: 3, activo: true },
  { id: 4, titulo: 'Cancha de Fútbol & Estacionamiento Amplio', descripcion: 'Cancha de césped natural y terreno amplio para estacionamiento.', imagen_url: 'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=1200&auto=format&fit=crop&q=80', orden: 4, activo: true }
];

export default function App() {
  const [turnos, setTurnos] = useState(DEFAULT_TURNOS);
  const [productos, setProductos] = useState(DEFAULT_PRODUCTOS);
  const [fotos, setFotos] = useState(DEFAULT_FOTOS);
  const [refreshCalKey, setRefreshCalKey] = useState(0);
  
  // Modales
  const [mostrarAdmin, setMostrarAdmin] = useState(false);
  const [mostrarBuscarReserva, setMostrarBuscarReserva] = useState(false);
  const [cotizacionParaReserva, setCotizacionParaReserva] = useState(null);

  // Cargar datos reales desde la API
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
      if (resFotos.success && resFotos.data?.length > 0) {
        setFotos(resFotos.data);
      }
    } catch (err) {
      console.warn('API no disponible temporalmente, utilizando datos iniciales cargados.');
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

  // Selección directa desde el calendario para cotizar/reservar
  const handleSeleccionarFechaTurnoDesdeCalendario = (fechaStr, turno) => {
    scrollToSection('cotizador');
    // Pre-iniciar reserva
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

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 selection:bg-brand-500 selection:text-white">
      {/* Barra de Navegación */}
      <Navbar
        onOpenAdmin={() => setMostrarAdmin(true)}
        onOpenBuscarReserva={() => setMostrarBuscarReserva(true)}
        onScrollTo={scrollToSection}
      />

      <main className="flex-1">
        {/* Portada / Hero */}
        <Hero onScrollTo={scrollToSection} />

        {/* Carrusel de Fotos */}
        <CarruselFotos fotos={fotos} />

        {/* Instalaciones: Pileta, Asador c/ Bacha, Horno Pizzero, Cancha, Baños Separados */}
        <Amenities />

        {/* Cotizador y Presupuestador Interactivo con descarga PDF */}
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

        {/* Ubicación y Mapa de Google Maps */}
        <section id="ubicacion" className="py-16 bg-white border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-50 text-rose-600 text-xs font-bold uppercase tracking-wider mb-3">
                <MapPin className="w-4 h-4 text-rose-500" />
                Ubicación del Predio
              </div>
              <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight mb-3">
                ¿Dónde está <span className="text-brand-600">RomaEventos</span>?
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Contamos con fácil acceso y terreno amplio para estacionamiento interno. Abrí la ubicación exacta en Google Maps para llegar directo.
              </p>
            </div>

            <div className="max-w-5xl mx-auto bg-slate-50 rounded-3xl border border-slate-200 overflow-hidden shadow-sm grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-7 h-72 sm:h-80 lg:h-auto min-h-[290px] bg-slate-200">
                <iframe
                  title="Ubicación RomaEventos en Google Maps"
                  src="https://maps.google.com/maps?q=-26.9754829,-65.0447083&t=k&z=16&output=embed"
                  className="w-full h-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>

              <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-slate-900 font-extrabold text-lg">
                    <Navigation className="w-5 h-5 text-brand-500 shrink-0" />
                    <span>Predio RomaEventos</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Tucumán, Argentina. Acceso cómodo con amplio terreno propio para estacionamiento seguro durante todo tu evento.
                  </p>
                  <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-500 space-y-1">
                    <div><strong className="text-slate-700">Coordenadas GPS:</strong> 26°58&apos;31.7&quot;S 65°02&apos;41.0&quot;W</div>
                    <div><strong className="text-slate-700">WhatsApp Dueño:</strong> +54 9 381 315-6458</div>
                  </div>
                </div>

                <a
                  href={GOOGLE_MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-extrabold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition-all"
                >
                  <MapPin className="w-4 h-4" />
                  <span>Abrir Ubicación en Google Maps</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-12 border-t border-slate-800 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8 pb-8 border-b border-slate-800">
            <div>
              <div className="flex items-center gap-2.5 text-white font-extrabold text-base mb-2.5">
                <img
                  src="/logofinal.png"
                  alt="Logo RomaEventos"
                  className="w-10 h-10 rounded-full object-cover border border-amber-300/40 shrink-0"
                />
                <span>RomaEventos</span>
              </div>
              <p className="text-slate-400 leading-relaxed mb-4">
                Predio exclusivo para cumpleaños y reuniones particulares. Incluye pileta, baño de mujeres (3 cubículos c/ ducha), baño de varones aparte, asador c/ bacha, horno pizzero, cancha de fútbol, amplio estacionamiento, 100 sillas y 5 tablones.
              </p>
            </div>

            <div>
              <h4 className="text-white font-bold text-sm mb-3">Contacto & Ubicación</h4>
              <ul className="space-y-2">
                <li className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>WhatsApp Dueño: +54 9 381 315-6458</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>contacto@romaeventos.com</span>
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-rose-400 shrink-0" />
                  <a
                    href={GOOGLE_MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white underline transition-colors"
                  >
                    Tucumán, Argentina (Ver en Google Maps)
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-white font-bold text-sm mb-3">Información Académica</h4>
              <p className="leading-relaxed">
                Proyecto desarrollado para la asignatura <strong>Habilitación Profesional 2026</strong>.
              </p>
              <p className="mt-1">
                <strong>Alumna:</strong> Elisa Micaela Ferreyra
              </p>
              <p className="mt-1">
                <strong>Institución:</strong> Universidad Tecnológica Nacional - Facultad Regional Tucumán (UTN-FRT).
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-slate-500">
            <span>© 2026 RomaEventos. Todos los derechos reservados.</span>
            <button
              onClick={() => setMostrarAdmin(true)}
              className="hover:text-white transition-colors underline"
            >
              Panel de Administración (Dueño)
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
            recargarDatos();
          }}
        />
      )}

      {/* Modal Buscar Reserva por Código */}
      {mostrarBuscarReserva && (
        <ConsultarReservaModal
          onClose={() => setMostrarBuscarReserva(false)}
        />
      )}

      {/* Modal Backoffice de Administración */}
      {mostrarAdmin && (
        <AdminModal
          onClose={() => setMostrarAdmin(false)}
          onDataUpdated={() => {
            recargarDatos();
          }}
        />
      )}
    </div>
  );
}
