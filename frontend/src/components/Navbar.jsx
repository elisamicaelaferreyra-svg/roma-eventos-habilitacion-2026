import React from 'react';
import { Calendar, Calculator, ShieldCheck, Search, MapPin } from 'lucide-react';

export default function Navbar({ onOpenAdmin, onOpenBuscarReserva, onScrollTo }) {
  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand */}
        <div 
          onClick={() => onScrollTo('hero')}
          className="cursor-pointer flex items-center gap-3"
        >
          <img
            src="/logofinal.png"
            alt="Logo RomaEventos"
            className="w-14 h-14 rounded-full object-cover shadow-sm border border-amber-200/80 shrink-0"
          />
          <div>
            <span className="text-xl font-extrabold text-slate-900 tracking-tight block">
              RomaEventos
            </span>
            <span className="text-xs font-semibold text-brand-500 tracking-wide uppercase">
              Predio Recreativo & Salón de Eventos
            </span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-600">
          <button 
            onClick={() => onScrollTo('carrusel')}
            className="hover:text-brand-500 transition-colors"
          >
            Galería
          </button>
          <button 
            onClick={() => onScrollTo('instalaciones')}
            className="hover:text-brand-500 transition-colors"
          >
            Instalaciones
          </button>
          <button 
            onClick={() => onScrollTo('cotizador')}
            className="hover:text-brand-500 transition-colors flex items-center gap-1.5"
          >
            <Calculator className="w-4 h-4 text-brand-500" />
            Cotizador Interactivo
          </button>
          <button 
            onClick={() => onScrollTo('calendario')}
            className="hover:text-brand-500 transition-colors flex items-center gap-1.5"
          >
            <Calendar className="w-4 h-4 text-sky-500" />
            Calendario de Turnos
          </button>
          <button 
            onClick={() => onScrollTo('ubicacion')}
            className="hover:text-brand-500 transition-colors flex items-center gap-1.5"
          >
            <MapPin className="w-4 h-4 text-rose-500" />
            Ubicación
          </button>
        </nav>

        {/* Action Buttons */}
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenBuscarReserva}
            className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-2 transition-all"
            title="Consultar estado de reserva existente"
          >
            <Search className="w-4 h-4 text-slate-500" />
            <span className="hidden sm:inline">Mi Reserva</span>
          </button>

          <button
            onClick={onOpenAdmin}
            className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-brand-500 hover:bg-brand-600 rounded-lg shadow-sm flex items-center gap-2 transition-all"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Acceso Admin</span>
          </button>
        </div>
      </div>
    </header>
  );
}
