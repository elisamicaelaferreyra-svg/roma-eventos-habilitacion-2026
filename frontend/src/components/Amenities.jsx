import React from 'react';
import { Waves, Flame, Armchair, Users, Trophy, Car } from 'lucide-react';

const INCLUIDOS = [
  {
    titulo: 'Pileta exclusiva',
    dato: 'Uso recreativo todo el turno',
    icon: Waves,
    color: 'text-sky-600 bg-sky-50'
  },
  {
    titulo: 'Asador + Horno pizzero',
    dato: 'Parrilla techada con bacha',
    icon: Flame,
    color: 'text-orange-600 bg-orange-50'
  },
  {
    titulo: '100 Sillas + 5 Tablones',
    dato: 'Mobiliario base incluido',
    icon: Armchair,
    color: 'text-[#173B5E] bg-slate-100'
  },
  {
    titulo: 'Baños separados',
    dato: '3 cubículos damas + ducha / caballeros',
    icon: Users,
    color: 'text-indigo-600 bg-indigo-50'
  },
  {
    titulo: 'Cancha de fútbol',
    dato: 'Amplio terreno parquizado',
    icon: Trophy,
    color: 'text-emerald-600 bg-emerald-50'
  },
  {
    titulo: 'Estacionamiento interno',
    dato: 'Predio cerrado y seguro',
    icon: Car,
    color: 'text-slate-700 bg-slate-100'
  }
];

export default function Amenities() {
  return (
    <section id="incluido" className="py-10 sm:py-12 bg-[#F8FAFC] border-y border-slate-200/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-xl mx-auto mb-7">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Todo incluido en tu reserva
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1.5">
            Todos los turnos incluyen acceso exclusivo al predio completo sin costos sorpresa.
          </p>
        </div>

        {/* Grilla compacta: 2 cols móvil, 3 cols desktop */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
          {INCLUIDOS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.titulo}
                className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs flex items-start gap-3"
              >
                <div className={`p-2 sm:p-2.5 rounded-xl shrink-0 ${item.color}`}>
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                    {item.titulo}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-snug">
                    {item.dato}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
