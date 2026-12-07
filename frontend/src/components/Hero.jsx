import React from 'react';
import { Waves, Flame, Award, Users, ArrowRight, CheckCircle2 } from 'lucide-react';

export default function Hero({ onScrollTo }) {
  return (
    <section id="hero" className="relative pt-12 pb-20 md:pt-16 md:pb-28 overflow-hidden bg-gradient-to-b from-brand-50/60 to-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-3xl mx-auto">
          {/* Logo principal */}
          <img
            src="/logofinal.png"
            alt="Logo RomaEventos"
            className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover mx-auto mb-5 shadow-xl border-2 border-amber-200/80"
          />

          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-100 text-brand-700 text-xs font-bold uppercase tracking-wider mb-6 shadow-sm">
            <Award className="w-4 h-4 text-brand-500" />
            RomaEventos • Alquiler Exclusivo para Eventos Particulares
          </div>

          {/* Heading */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-tight sm:leading-none mb-6">
            El lugar perfecto para tu <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-500 to-sky-600">cumpleaños o reunión</span>
          </h1>

          <p className="text-lg text-slate-600 leading-relaxed mb-8 max-w-2xl mx-auto">
            Bienvenido a <strong>RomaEventos</strong>. Tu alquiler ya incluye pileta, baños equipados, asador con bacha, horno pizzero, cancha de fútbol, amplio estacionamiento, <strong>100 sillas y 5 tablones</strong>. Si necesitás más unidades, sumalas con nuestro selector deslizante y reservá por WhatsApp.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-10">
            <button
              onClick={() => onScrollTo('cotizador')}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-bold text-base shadow-lg shadow-brand-500/25 flex items-center justify-center gap-2.5 transition-all transform hover:-translate-y-0.5"
            >
              Armar Presupuesto Online
              <ArrowRight className="w-5 h-5" />
            </button>
            <button
              onClick={() => onScrollTo('calendario')}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-base shadow-sm transition-all"
            >
              Ver Fechas Disponibles
            </button>
          </div>

          {/* Imagen de Portada del Quincho */}
          <div className="mb-12 relative rounded-3xl overflow-hidden shadow-2xl border-4 border-white group">
            <img 
              src="/quincho.jpg" 
              alt="Instalaciones del Quincho para Eventos" 
              className="w-full h-64 sm:h-96 object-cover group-hover:scale-105 transition-transform duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent flex items-end p-6">
              <div className="text-left text-white">
                <span className="inline-block px-3 py-1 rounded-full bg-brand-500/90 backdrop-blur-sm text-xs font-bold uppercase tracking-wider mb-2">
                  Predio Exclusivo • RomaEventos
                </span>
                <h3 className="text-lg sm:text-2xl font-extrabold text-white tracking-tight drop-shadow-md">
                  Quincho Integral RomaEventos con Pileta, Asador c/ Bacha, Horno Pizzero y Cancha
                </h3>
                <p className="text-xs sm:text-sm text-slate-200 drop-shadow">
                  Incluye 100 sillas, 5 tablones, baños diferenciados y terreno amplio para estacionamiento.
                </p>
              </div>
            </div>
          </div>

          {/* Key Amenities Highlighting (As required) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-4xl mx-auto pt-6 border-t border-slate-200/80">
            <div className="bg-white/80 backdrop-blur-sm p-3.5 rounded-xl border border-slate-200/80 shadow-sm flex items-center gap-2.5 text-left">
              <div className="p-2 rounded-lg bg-sky-50 text-sky-600">
                <Waves className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 block">Pileta Incluida</span>
                <span className="text-[11px] text-slate-500">Uso recreativo</span>
              </div>
            </div>

            <div className="bg-white/80 backdrop-blur-sm p-3.5 rounded-xl border border-slate-200/80 shadow-sm flex items-center gap-2.5 text-left">
              <div className="p-2 rounded-lg bg-orange-50 text-orange-600">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 block">Asador c/ Bacha</span>
                <span className="text-[11px] text-slate-500">+ 1 Horno pizzero</span>
              </div>
            </div>

            <div className="bg-white/80 backdrop-blur-sm p-3.5 rounded-xl border border-slate-200/80 shadow-sm flex items-center gap-2.5 text-left">
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 block">Baños Separados</span>
                <span className="text-[11px] text-slate-500">Mujer (3 cub. + ducha) y Varón</span>
              </div>
            </div>

            <div className="bg-white/80 backdrop-blur-sm p-3.5 rounded-xl border border-slate-200/80 shadow-sm flex items-center gap-2.5 text-left">
              <div className="p-2 rounded-lg bg-green-50 text-green-600">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 block">100 Sillas + 5 Tablones</span>
                <span className="text-[11px] text-slate-500">Cancha y estacionamiento</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
