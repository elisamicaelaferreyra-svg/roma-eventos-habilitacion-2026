import React from 'react';
import { Waves, Flame, Users, Trophy, Sparkles, Check, Armchair } from 'lucide-react';

export default function Amenities() {
  const features = [
    {
      title: 'Pileta de Uso Recreativo',
      desc: 'Amplia piscina incluida en el alquiler con solárium y cerco perimetral de seguridad. Agua filtrada y tratada para disfrutar en familia y con amigos.',
      icon: Waves,
      badge: 'Incluido en el alquiler',
      imageUrl: 'https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?auto=format&fit=crop&w=800&q=80',
      bullets: ['Uso exclusivo del evento', 'Solárium amplio', 'Agua clorada y filtrada', 'Ideal para familia y niños']
    },
    {
      title: 'Baño de Mujeres (3 Cubículos + Ducha) y Varones Aparte',
      desc: 'Sanitarios totalmente independientes: el baño de mujeres cuenta con 3 cubículos cómodos (ideal para familias) y 1 ducha, mientras que el sector de varones se encuentra separado aparte.',
      icon: Users,
      badge: 'Ideal para familias',
      imageUrl: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
      bullets: ['Mujeres: 3 cubículos cómodos', 'Mujeres: cuenta con 1 ducha', 'Baño de varones por aparte', 'Limpieza e higiene garantizada']
    },
    {
      title: 'Sector de Asador con Bacha y Horno Pizzero',
      desc: 'Sector de asador techado completo equipado con bacha de agua y mesada de apoyo, más 1 horno pizzero incluido para cocinar pizzas, empanadas o carnes.',
      icon: Flame,
      badge: 'Asador c/ Bacha + Horno',
      imageUrl: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80',
      bullets: ['Parrilla amplia techada', 'Mesada equipada con bacha', 'Incluye 1 horno pizzero', 'Iluminación nocturna']
    },
    {
      title: 'Cancha de Fútbol y Terreno Amplio para Estacionamiento',
      desc: 'Gran predio verde con cancha de fútbol y un terreno amplio dentro del establecimiento pensado para estacionar cómodamente los vehículos de todos los invitados.',
      icon: Trophy,
      badge: 'Cancha y Estacionamiento',
      imageUrl: 'https://images.unsplash.com/photo-1529900241459-7ff404a39f60?auto=format&fit=crop&w=800&q=80',
      bullets: ['Cancha de fútbol en césped', 'Terreno amplio para estacionar', 'Predio cerrado y seguro', 'Espacio libre para juegos']
    }
  ];

  return (
    <section id="instalaciones" className="py-20 bg-slate-50 border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-200 text-slate-700 text-xs font-bold uppercase tracking-wider mb-3">
            <Sparkles className="w-4 h-4 text-brand-500" />
            Servicios e Infraestructura
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4">
            Todo lo que incluye el alquiler en <span className="text-brand-600">RomaEventos</span>
          </h2>
          <p className="text-base text-slate-600 leading-relaxed">
            Al alquilar cualquier turno en <strong>RomaEventos</strong>, accedés de forma exclusiva a todas nuestras instalaciones y mobiliario base incluido:
          </p>
        </div>

        {/* Grid of Amenities */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-10">
          {features.map((item, index) => {
            const Icon = item.icon;
            return (
              <div 
                key={index}
                className="bg-white rounded-2xl overflow-hidden border border-slate-200/90 shadow-sm hover:shadow-md transition-all group flex flex-col sm:flex-row"
              >
                {/* Image */}
                <div className="sm:w-2/5 h-48 sm:h-auto relative overflow-hidden">
                  <img 
                    src={item.imageUrl} 
                    alt={item.title} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3 bg-slate-900/80 backdrop-blur-sm text-white text-[11px] font-bold px-2.5 py-1 rounded-md">
                    {item.badge}
                  </div>
                </div>

                {/* Content */}
                <div className="sm:w-3/5 p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2.5 mb-2">
                      <div className="p-2 rounded-lg bg-brand-50 text-brand-500 shrink-0">
                        <Icon className="w-5 h-5" />
                      </div>
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 leading-snug">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-sm text-slate-600 mb-4 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>

                  {/* Bullet points */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3 border-t border-slate-100">
                    {item.bullets.map((b, bIdx) => (
                      <div key={bIdx} className="flex items-center gap-1.5 text-xs text-slate-700">
                        <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Destacado: Mobiliario Base Incluido */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-brand-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="p-3.5 rounded-2xl bg-brand-500/20 border border-brand-400/30 text-brand-300 shrink-0">
              <Armchair className="w-8 h-8" />
            </div>
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-extrabold uppercase tracking-wider mb-1.5">
                Equipamiento Incluido con el Alquiler
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Incluye 100 Sillas + 5 Tablones + 1 Horno Pizzero
              </h3>
              <p className="text-sm text-slate-300 mt-1 max-w-2xl">
                El valor del turno ya incluye todo este equipamiento base sin costo extra. Si tu evento requiere mayor capacidad, podés sumar sillas o tablones adicionales en el cotizador de abajo.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-3 shrink-0">
            <div className="px-4 py-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10 text-center min-w-[95px]">
              <span className="text-2xl font-black text-white block">100</span>
              <span className="text-[11px] text-slate-300 font-semibold uppercase">Sillas</span>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10 text-center min-w-[95px]">
              <span className="text-2xl font-black text-white block">5</span>
              <span className="text-[11px] text-slate-300 font-semibold uppercase">Tablones</span>
            </div>
            <div className="px-4 py-3 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/10 text-center min-w-[95px]">
              <span className="text-2xl font-black text-amber-400 block">1</span>
              <span className="text-[11px] text-slate-300 font-semibold uppercase">Horno Pizzero</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
