import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Camera, Play, Pause } from 'lucide-react';

export default function CarruselFotos({ fotos = [] }) {
  const [indiceActual, setIndiceActual] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);

  const fotosActivas = fotos.filter(f => f.activo !== false);

  useEffect(() => {
    if (indiceActual >= fotosActivas.length && fotosActivas.length > 0) {
      setIndiceActual(0);
    }
  }, [fotosActivas.length, indiceActual]);

  useEffect(() => {
    if (!autoPlay || fotosActivas.length <= 1) return;
    const timer = setInterval(() => {
      setIndiceActual(prev => (prev + 1) % fotosActivas.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [autoPlay, fotosActivas.length]);

  if (fotosActivas.length === 0) return null;

  const fotoActual = fotosActivas[indiceActual] || fotosActivas[0];

  const anterior = () => {
    setIndiceActual(prev => (prev - 1 + fotosActivas.length) % fotosActivas.length);
  };

  const siguiente = () => {
    setIndiceActual(prev => (prev + 1) % fotosActivas.length);
  };

  return (
    <section id="carrusel" className="py-16 bg-white border-t border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-50 text-brand-600 text-xs font-bold uppercase tracking-wider mb-3">
            <Camera className="w-4 h-4 text-brand-500" />
            Galería de Fotos
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-3">
            Conocé las instalaciones de <span className="text-brand-600">RomaEventos</span>
          </h2>
          <p className="text-sm sm:text-base text-slate-600">
            Recorré nuestros espacios preparados para cumpleaños, reuniones familiares y celebraciones particulares.
          </p>
        </div>

        {/* Carrusel Principal */}
        <div className="max-w-5xl mx-auto">
          <div className="relative rounded-3xl overflow-hidden shadow-2xl border-4 border-slate-100 bg-slate-900 aspect-[16/9] max-h-[520px] group">
            <img
              src={fotoActual.imagen_url}
              alt={fotoActual.titulo}
              className="w-full h-full object-cover transition-all duration-700"
            />

            {/* Overlay con título y descripción */}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent flex items-end p-6 sm:p-8">
              <div className="text-white max-w-2xl">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-brand-500/90 text-[11px] font-bold uppercase tracking-wider mb-2">
                  Foto {indiceActual + 1} de {fotosActivas.length}
                </span>
                <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight drop-shadow">
                  {fotoActual.titulo}
                </h3>
                {fotoActual.descripcion && (
                  <p className="text-xs sm:text-sm text-slate-200 mt-1 leading-relaxed drop-shadow">
                    {fotoActual.descripcion}
                  </p>
                )}
              </div>
            </div>

            {/* Botones Anterior / Siguiente */}
            {fotosActivas.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={anterior}
                  className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-lg flex items-center justify-center transition-all opacity-90 hover:scale-105"
                  title="Foto anterior"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={siguiente}
                  className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-lg flex items-center justify-center transition-all opacity-90 hover:scale-105"
                  title="Foto siguiente"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            {/* Botón Play/Pause Autoplay */}
            {fotosActivas.length > 1 && (
              <button
                type="button"
                onClick={() => setAutoPlay(!autoPlay)}
                className="absolute top-4 right-4 px-3 py-1.5 rounded-full bg-slate-900/70 hover:bg-slate-900 text-white text-xs font-semibold backdrop-blur-sm flex items-center gap-1.5 transition-all"
                title={autoPlay ? 'Pausar presentación' : 'Reproducir presentación'}
              >
                {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{autoPlay ? 'Auto' : 'Pausado'}</span>
              </button>
            )}
          </div>

          {/* Miniaturas / Indicadores */}
          {fotosActivas.length > 1 && (
            <div className="mt-4 flex items-center justify-center gap-2.5 overflow-x-auto py-2 px-1">
              {fotosActivas.map((foto, idx) => (
                <button
                  key={foto.id || idx}
                  type="button"
                  onClick={() => setIndiceActual(idx)}
                  className={`relative rounded-xl overflow-hidden w-20 h-14 sm:w-24 sm:h-16 shrink-0 border-2 transition-all ${
                    idx === indiceActual
                      ? 'border-brand-500 ring-2 ring-brand-500/30 scale-105 shadow-md'
                      : 'border-slate-200 opacity-60 hover:opacity-100'
                  }`}
                  title={foto.titulo}
                >
                  <img
                    src={foto.imagen_url}
                    alt={foto.titulo}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
