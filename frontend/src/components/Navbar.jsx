import React from 'react';

export default function Navbar({ onScrollTo }) {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Izquierda: Isotipo compacto + Nombre */}
        <button
          type="button"
          onClick={() => onScrollTo('hero')}
          className="flex items-center gap-2.5 text-left focus:outline-none group"
        >
          <img
            src="/logofinal.png"
            alt="RomaEventos"
            className="w-9 h-9 rounded-full object-cover border border-slate-200 shadow-2xs shrink-0 group-hover:scale-105 transition-transform"
          />
          <span className="text-lg font-extrabold text-[#173B5E] tracking-tight">
            RomaEventos
          </span>
        </button>

        {/* Navegación limpia en Desktop */}
        <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-600">
          <button
            type="button"
            onClick={() => onScrollTo('incluido')}
            className="hover:text-[#173B5E] transition-colors"
          >
            Todo incluido
          </button>
          <button
            type="button"
            onClick={() => onScrollTo('cotizador')}
            className="hover:text-[#173B5E] transition-colors"
          >
            Presupuestador
          </button>
          <button
            type="button"
            onClick={() => onScrollTo('calendario')}
            className="hover:text-[#173B5E] transition-colors"
          >
            Disponibilidad
          </button>
          <button
            type="button"
            onClick={() => onScrollTo('ubicacion')}
            className="hover:text-[#173B5E] transition-colors"
          >
            Ubicación
          </button>
        </nav>
      </div>
    </header>
  );
}
