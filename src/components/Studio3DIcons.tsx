import React from 'react';

export type StudioIconKind =
  | 'picMaker'
  | 'farmanLibrary'
  | 'storyMaker'
  | 'recording'
  | 'miniGames'
  | 'hisabKitab'
  | 'promptGenerator'
  | 'myGallery'
  | 'myStories'
  | 'settings';

export const Studio3DIcon: React.FC<{ kind: StudioIconKind; className?: string }> = ({
  kind,
  className = 'w-12 h-12',
}) => {
  const palettes: Record<StudioIconKind, { a: string; b: string; glow: string }> = {
    picMaker: { a: '#3b82f6', b: '#8b5cf6', glow: 'rgba(59,130,246,0.45)' },
    farmanLibrary: { a: '#f59e0b', b: '#fde047', glow: 'rgba(245,158,11,0.45)' },
    storyMaker: { a: '#8b5cf6', b: '#ec4899', glow: 'rgba(139,92,246,0.45)' },
    recording: { a: '#06b6d4', b: '#3b82f6', glow: 'rgba(6,182,212,0.45)' },
    miniGames: { a: '#6366f1', b: '#22d3ee', glow: 'rgba(99,102,241,0.45)' },
    hisabKitab: { a: '#10b981', b: '#f59e0b', glow: 'rgba(16,185,129,0.42)' },
    promptGenerator: { a: '#f59e0b', b: '#6366f1', glow: 'rgba(245,158,11,0.45)' },
    myGallery: { a: '#38bdf8', b: '#818cf8', glow: 'rgba(56,189,248,0.42)' },
    myStories: { a: '#a855f7', b: '#fbbf24', glow: 'rgba(168,85,247,0.42)' },
    settings: { a: '#94a3b8', b: '#f59e0b', glow: 'rgba(148,163,184,0.35)' },
  };

  const { a, b } = palettes[kind];
  const gid = `grad-${kind}`;

  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id={gid} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={a} />
          <stop offset="100%" stopColor={b} />
        </linearGradient>
        <linearGradient id={`${gid}-bevel`} x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
          <stop offset="50%" stopColor="#ffffff" stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.45" />
        </linearGradient>
      </defs>

      {/* 3D extruded base */}
      <rect x="6" y="10" width="52" height="48" rx="14" fill="#070a14" />
      <rect x="6" y="6" width="52" height="48" rx="14" fill={`url(#${gid})`} fillOpacity="0.22" />
      <rect x="6.75" y="6.75" width="50.5" height="46.5" rx="13.25" stroke={`url(#${gid})`} strokeWidth="1.5" />
      <rect x="9" y="9" width="46" height="42" rx="11" fill={`url(#${gid}-bevel)`} />

      {kind === 'picMaker' && (
        <>
          <rect x="17" y="18" width="30" height="24" rx="5" fill={`url(#${gid})`} />
          <circle cx="26" cy="26" r="3.5" fill="#fef08a" />
          <path d="M19 39L27 30L33 36L38 31L45 39H19Z" fill="#0f172a" fillOpacity="0.7" />
        </>
      )}
      {kind === 'farmanLibrary' && (
        <>
          <path d="M16 18C16 15.8 17.8 14 20 14H46V44H20C17.8 44 16 42.2 16 40V18Z" fill={`url(#${gid})`} />
          <path d="M21 14V44" stroke="#09090b" strokeWidth="2.5" />
          <path d="M27 23H40M27 29H38M27 35H35" stroke="#09090b" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {kind === 'storyMaker' && (
        <>
          <rect x="14" y="19" width="14" height="22" rx="3" fill={`url(#${gid})`} fillOpacity="0.75" />
          <rect x="25" y="15" width="16" height="26" rx="3.5" fill={`url(#${gid})`} />
          <rect x="37" y="21" width="13" height="20" rx="3" fill="#fde047" fillOpacity="0.85" />
        </>
      )}
      {kind === 'recording' && (
        <>
          <rect x="26" y="14" width="12" height="20" rx="6" fill={`url(#${gid})`} />
          <path d="M20 28C20 34.6 25.4 40 32 40C38.6 40 44 34.6 44 28" stroke="#e2e8f0" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M32 40V46M25 46H39" stroke="#e2e8f0" strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}
      {kind === 'miniGames' && (
        <>
          <path d="M18 25C18 21.7 20.7 19 24 19H40C43.3 19 46 21.7 46 25L48 37C48.4 39.5 46.5 41.5 44 41.5C42 41.5 40.3 40.2 39.6 38.4L38 35H26L24.4 38.4C23.7 40.2 22 41.5 20 41.5C17.5 41.5 15.6 39.5 16 37L18 25Z" fill={`url(#${gid})`} />
          <path d="M23 28H29M26 25V31" stroke="#09090b" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="38" cy="26" r="1.8" fill="#fef08a" />
          <circle cx="41" cy="30" r="1.8" fill="#ffffff" />
        </>
      )}
      {kind === 'hisabKitab' && (
        <>
          <rect x="18" y="15" width="28" height="32" rx="4" fill={`url(#${gid})`} />
          <rect x="22" y="19" width="20" height="7" rx="2" fill="#09090b" fillOpacity="0.7" />
          <circle cx="25" cy="32" r="2" fill="#09090b" />
          <circle cx="32" cy="32" r="2" fill="#09090b" />
          <circle cx="39" cy="32" r="2" fill="#09090b" />
          <circle cx="25" cy="39" r="2" fill="#09090b" />
          <circle cx="32" cy="39" r="2" fill="#09090b" />
          <circle cx="39" cy="39" r="2" fill="#fef08a" />
        </>
      )}
      {kind === 'promptGenerator' && (
        <>
          <rect x="16" y="17" width="32" height="24" rx="5" fill={`url(#${gid})`} />
          <path d="M28 24L39 29L28 34V24Z" fill="#09090b" />
          <path d="M20 45H44" stroke="#fde047" strokeWidth="2.5" strokeLinecap="round" />
        </>
      )}
      {kind === 'myGallery' && (
        <>
          <rect x="16" y="18" width="22" height="18" rx="4" fill={`url(#${gid})`} fillOpacity="0.7" />
          <rect x="24" y="23" width="24" height="20" rx="4" fill={`url(#${gid})`} />
          <circle cx="32" cy="30" r="2.5" fill="#fef08a" />
        </>
      )}
      {kind === 'myStories' && (
        <>
          <path d="M18 16H40L46 22V44H18V16Z" fill={`url(#${gid})`} />
          <path d="M24 26H40M24 32H40M24 38H34" stroke="#09090b" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {kind === 'settings' && (
        <>
          <circle cx="32" cy="30" r="10" stroke={`url(#${gid})`} strokeWidth="5" />
          <circle cx="32" cy="30" r="4" fill="#fde047" />
        </>
      )}
    </svg>
  );
};
