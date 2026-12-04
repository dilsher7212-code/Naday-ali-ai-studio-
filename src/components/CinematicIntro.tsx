import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX, SkipForward } from 'lucide-react';
import { soundEngine } from '../lib/audio';
import { AppLanguage, translations } from '../lib/i18n';

interface CinematicIntroProps {
  language: AppLanguage;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onComplete: () => void;
}

export const CinematicIntro: React.FC<CinematicIntroProps> = ({
  language,
  soundEnabled,
  onToggleSound,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'dark' | 'beam' | 'logo' | 'fadeout'>('dark');
  const [needsSoundTap, setNeedsSoundTap] = useState(false);
  const t = translations[language];

  useEffect(() => {
    soundEngine.enabled = soundEnabled;
    if (soundEnabled) {
      soundEngine.playCinematicIntro().then((started) => {
        if (!started) setNeedsSoundTap(true);
      });
    }

    const t1 = window.setTimeout(() => setPhase('beam'), 250);
    const t2 = window.setTimeout(() => setPhase('logo'), 900);
    const t3 = window.setTimeout(() => setPhase('fadeout'), 3350);
    const t4 = window.setTimeout(() => onComplete(), 3850);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onComplete]);

  // Glowing particles canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 65 }, (_, i) => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 2.2 + 0.8,
      vx: (Math.random() - 0.5) * 0.9,
      vy: -Math.random() * 1.1 - 0.3,
      gold: i % 2 === 0,
      alpha: Math.random() * 0.7 + 0.3,
    }));

    let raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) p.y = canvas.height + 10;
        if (p.x < -10) p.x = canvas.width + 10;
        if (p.x > canvas.width + 10) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.gold
          ? `rgba(251, 191, 36, ${p.alpha})`
          : `rgba(59, 130, 246, ${p.alpha})`;
        ctx.shadowBlur = 12;
        ctx.shadowColor = p.gold ? '#fbbf24' : '#3b82f6';
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const handleTapSound = async () => {
    soundEngine.enabled = true;
    const ok = await soundEngine.playCinematicIntro();
    if (ok) setNeedsSoundTap(false);
  };

  return (
    <div
      className={`fixed inset-0 z-50 bg-[#020307] flex flex-col items-center justify-center overflow-hidden transition-opacity duration-500 ${
        phase === 'fadeout' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

      {/* Golden + Electric Blue Light Beam */}
      <div
        className={`absolute inset-x-0 top-1/2 -translate-y-1/2 h-44 pointer-events-none transition-all duration-1000 ${
          phase === 'dark' ? 'opacity-0 scale-x-0' : 'opacity-100 scale-x-100'
        }`}
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(251,191,36,0.32) 0%, rgba(59,130,246,0.22) 38%, rgba(124,58,237,0.12) 65%, transparent 80%)',
          filter: 'blur(26px)',
        }}
      />

      {/* Horizontal sharp beam streak */}
      <div
        className={`absolute inset-x-0 top-1/2 -translate-y-1/2 h-[2px] pointer-events-none transition-all duration-700 ${
          phase === 'beam' ? 'opacity-100 scale-x-100' : 'opacity-30 scale-x-110'
        }`}
        style={{
          background:
            'linear-gradient(90deg, transparent 5%, #3b82f6 30%, #fbbf24 50%, #3b82f6 70%, transparent 95%)',
          boxShadow: '0 0 24px #fbbf24',
        }}
      />

      {/* 3D Logo + Title Reveal */}
      <div
        className={`relative z-10 flex flex-col items-center text-center px-6 transition-all duration-700 ${
          phase === 'logo' || phase === 'fadeout'
            ? 'opacity-100 scale-100 translate-y-0'
            : 'opacity-0 scale-90 translate-y-4'
        }`}
      >
        <div className="relative w-28 h-28 sm:w-36 sm:h-36 rounded-3xl p-1 bg-gradient-to-br from-amber-300 via-amber-500 to-indigo-600 shadow-[0_0_55px_rgba(251,191,36,0.45)] mb-6">
          <img
            src="/src/assets/images/studio_logo_emblem_1796386801834.jpg"
            alt="ALI AI STUDIO 3D Crest"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover rounded-[20px]"
          />
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold font-display tracking-tight bg-gradient-to-r from-amber-200 via-amber-400 to-sky-300 bg-clip-text text-transparent drop-shadow-[0_4px_24px_rgba(251,191,36,0.3)]">
          {t.appName}
        </h1>
        <p className="mt-3 text-sm sm:text-base font-medium tracking-[0.28em] text-sky-200/90 uppercase">
          {t.tagline}
        </p>
      </div>

      {/* Intro Controls */}
      <div className="fixed bottom-8 inset-x-0 flex flex-wrap items-center justify-center gap-3 px-4 z-20">
        {needsSoundTap && (
          <button
            onClick={handleTapSound}
            className="glow-btn-gold px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            {t.tapForSound}
          </button>
        )}
        <button
          onClick={() => {
            onToggleSound();
            soundEngine.enabled = !soundEnabled;
          }}
          className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-medium text-slate-200 flex items-center gap-2 cursor-pointer transition-colors"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          {soundEnabled ? t.soundOn : t.soundOff}
        </button>
        <button
          onClick={onComplete}
          className="px-4 py-2.5 rounded-xl bg-blue-600/80 hover:bg-blue-500 border border-blue-400/30 text-xs sm:text-sm font-semibold text-white flex items-center gap-2 cursor-pointer transition-colors"
        >
          {t.skipIntro}
          <SkipForward className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
