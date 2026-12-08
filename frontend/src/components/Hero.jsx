import React from 'react';
import { ArrowRight, Calendar } from 'lucide-react';
import CarruselFotos from './CarruselFotos';

export default function Hero({ onScrollTo, fotos = [] }) {
  return (
    <section id="hero" className="pt-8 pb-12 sm:pt-12 sm:pb-16 bg-gradient-to-b from-slate-50 to-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-10">
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-tight mb-3">
            Tu evento exclusivo en <span className="text-[#173B5E]">RomaEventos</span>
          </h1>

          <p className="text-sm sm:text-base text-slate-600 leading-relaxed mb-6">
            Alquilá el predio completo por turnos para cumpleaños y reuniones. Armá tu presupuesto en vivo y reservá directo por WhatsApp.
          </p>

          {/* Dos CTAs claros */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onScrollTo('cotizador')}
              className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-[#173B5E] hover:bg-[#122f4b] text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 transition-all"
            >
              <span>Armar Presupuesto Online</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onScrollTo('calendario')}
              className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-white border border-slate-300 hover:border-[#173B5E] hover:text-[#173B5E] text-slate-700 font-bold text-sm flex items-center justify-center gap-2 transition-all"
            >
              <Calendar className="w-4 h-4 text-sky-600" />
              <span>Ver Disponibilidad</span>
            </button>
          </div>
        </div>

        {/* Carrusel de Fotos Reales integrado directamente debajo de los CTA */}
        <CarruselFotos fotos={fotos} />
      </div>
    </section>
  );
}
