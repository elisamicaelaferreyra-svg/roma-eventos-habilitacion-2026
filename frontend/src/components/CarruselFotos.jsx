import React, { useState, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

function obtenerEtiquetaCorta(titulo = '') {
  const t = titulo.toLowerCase();
  if (t.includes('pileta') || t.includes('piscina')) return 'Pileta';
  if (t.includes('cancha') || t.includes('fútbol') || t.includes('futbol')) return 'Cancha';
  if (t.includes('parque') || t.includes('estacionamiento') || t.includes('verde')) return 'Parque';
  if (t.includes('asador') || t.includes('horno') || t.includes('parrilla')) return 'Asador';
  return 'Quincho';
}

export default function CarruselFotos({ fotos = [] }) {
  const [indiceActual, setIndiceActual] = useState(0);
  const touchStartX = useRef(null);

  const fotosActivas = fotos.filter(f => f.activo !== false);

  useEffect(() => {
    if (indiceActual >= fotosActivas.length && fotosActivas.length > 0) {
      setIndiceActual(0);
    }
  }, [fotosActivas.length, indiceActual]);

  useEffect(() => {
    if (fotosActivas.length <= 1) return;
    const timer = setInterval(() => {
      setIndiceActual(prev => (prev + 1) % fotosActivas.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [fotosActivas.length]);

  if (fotosActivas.length === 0) return null;

  const fotoActual = fotosActivas[indiceActual] || fotosActivas[0];
  const etiqueta = fotoActual.etiqueta || obtenerEtiquetaCorta(fotoActual.titulo);

  const anterior = () => {
    setIndiceActual(prev => (prev - 1 + fotosActivas.length) % fotosActivas.length);
  };

  const siguiente = () => {
    setIndiceActual(prev => (prev + 1) % fotosActivas.length);
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || fotosActivas.length <= 1) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) siguiente();
      else anterior();
    }
    touchStartX.current = null;
  };

  return (
    <div id="carrusel" className="w-full max-w-4xl mx-auto">
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="relative rounded-2xl overflow-hidden shadow-lg border border-slate-200 bg-slate-900 aspect-[16/10] sm:aspect-[16/9] max-h-[460px] select-none"
      >
        <img
          src={fotoActual.imagen_url || '/quincho.jpg'}
          alt={fotoActual.titulo || 'Predio RomaEventos'}
          onError={(e) => {
            if (!e.currentTarget.src.endsWith('/quincho.jpg')) {
              e.currentTarget.src = '/quincho.jpg';
            }
          }}
          className="w-full h-full object-cover transition-opacity duration-500"
        />

        {/* Overlay inferior sutil */}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/15 to-transparent flex items-end justify-between p-4 sm:p-6">
          <div className="text-left text-white">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-sky-500/90 text-white text-[11px] font-bold uppercase tracking-wider mb-1.5">
              {etiqueta}
            </span>
            <h3 className="text-base sm:text-xl font-bold tracking-tight drop-shadow-sm">
              {fotoActual.titulo}
            </h3>
            {fotoActual.descripcion && (
              <p className="text-xs text-slate-200 mt-0.5 line-clamp-1 sm:line-clamp-2 max-w-xl">
                {fotoActual.descripcion}
              </p>
            )}
          </div>

          {fotosActivas.length > 1 && (
            <span className="hidden sm:inline-block px-2.5 py-1 rounded-full bg-black/50 text-white text-[11px] font-semibold backdrop-blur-xs shrink-0">
              {indiceActual + 1} / {fotosActivas.length}
            </span>
          )}
        </div>

        {/* Controles táctiles / flechas */}
        {fotosActivas.length > 1 && (
          <>
            <button
              type="button"
              onClick={anterior}
              aria-label="Foto anterior"
              className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-white text-[#173B5E] shadow-md flex items-center justify-center transition-transform active:scale-95"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={siguiente}
              aria-label="Foto siguiente"
              className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-white text-[#173B5E] shadow-md flex items-center justify-center transition-transform active:scale-95"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Puntos indicadores + miniaturas limpias */}
      {fotosActivas.length > 1 && (
        <div className="mt-3 flex flex-col items-center gap-2.5">
          <div className="flex items-center justify-center gap-1.5">
            {fotosActivas.map((foto, idx) => (
              <button
                key={foto.id || idx}
                type="button"
                onClick={() => setIndiceActual(idx)}
                aria-label={`Ver foto ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === indiceActual ? 'w-6 bg-[#173B5E]' : 'w-2 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>

          <div className="hidden sm:flex items-center justify-center gap-2 overflow-x-auto py-1 max-w-full">
            {fotosActivas.map((foto, idx) => (
              <button
                key={foto.id || idx}
                type="button"
                onClick={() => setIndiceActual(idx)}
                className={`relative rounded-xl overflow-hidden w-20 h-12 shrink-0 border-2 transition-all ${
                  idx === indiceActual
                    ? 'border-[#173B5E] ring-2 ring-[#173B5E]/20'
                    : 'border-slate-200 opacity-65 hover:opacity-100'
                }`}
                title={foto.titulo}
              >
                <img
                  src={foto.imagen_url || '/quincho.jpg'}
                  alt={foto.titulo}
                  onError={(e) => {
                    if (!e.currentTarget.src.endsWith('/quincho.jpg')) {
                      e.currentTarget.src = '/quincho.jpg';
                    }
                  }}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
