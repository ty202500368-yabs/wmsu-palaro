import { useEffect, useMemo, useState } from 'react';
import { Camera } from 'lucide-react';
import { api } from '../api/client';
import { PALARO_HIGHLIGHTS } from '../data/palaroHighlights';

function shufflePhotos(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function PhotoStrip({ photos, isDuplicate = false }) {
  return (
    <div
      className={`flex shrink-0 items-center gap-4 pr-4 ${isDuplicate ? 'palaro-marquee-duplicate' : ''}`}
      aria-hidden={isDuplicate || undefined}
    >
      {photos.map((photo) => (
        <div
          key={`${isDuplicate ? 'dup' : 'main'}-${photo.id}`}
          className="group relative shrink-0 w-64 sm:w-72 lg:w-80 aspect-[4/3] rounded-xl overflow-hidden border border-stone-200 bg-white p-1.5 shadow-xs"
        >
          <div className="w-full h-full rounded-lg overflow-hidden bg-stone-100">
            <img
              src={photo.src}
              alt={isDuplicate ? '' : photo.alt}
              loading="lazy"
              decoding="async"
              className={`w-full h-full object-cover ${photo.objectPosition || 'object-center'} transition-transform duration-500 ease-out group-hover:scale-105`}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function PalaroHighlightMarquee() {
  const [photos, setPhotos] = useState(PALARO_HIGHLIGHTS);

  useEffect(() => {
    let active = true;
    api
      .get('/highlights')
      .then((res) => {
        if (!active || !Array.isArray(res?.highlights)) return;
        setPhotos(
          res.highlights.map((h) => ({
            id: h.id,
            src: h.image_url,
            alt: h.alt_text || 'WMSU Palaro highlight photo',
            objectPosition: h.object_position || 'object-center',
          }))
        );
      })
      .catch(() => {
        // Keep bundled fallback photos if the API is unreachable
      });
    return () => {
      active = false;
    };
  }, []);

  const randomizedPhotos = useMemo(() => shufflePhotos(photos), [photos]);

  if (randomizedPhotos.length === 0) {
    return null;
  }

  return (
    <section aria-label="Previous Palaro Highlights" className="space-y-4 py-2">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-stone-200 pb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-crimson-800 inline-flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5" aria-hidden="true" /> Palaro Archives
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-slate-900 mt-0.5">
              Previous Palaro Highlights
            </h2>
          </div>

          <span className="text-[11px] font-medium text-slate-500 self-start sm:self-auto">
            Photos: The University Digest
          </span>
        </div>
      </div>

      <div className="relative palaro-marquee-container overflow-hidden py-1">
        <div
          className="pointer-events-none hidden sm:block absolute inset-y-0 left-0 w-12 lg:w-20 z-10 bg-gradient-to-r from-[#f8f6f2] dark:from-[#0f1115] to-transparent"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-12 lg:w-20 z-10 bg-gradient-to-l from-[#f8f6f2] dark:from-[#0f1115] to-transparent"
          aria-hidden="true"
        />

        <div className="palaro-marquee-track">
          <PhotoStrip photos={randomizedPhotos} />
          <PhotoStrip photos={randomizedPhotos} isDuplicate />
        </div>
      </div>
    </section>
  );
}
