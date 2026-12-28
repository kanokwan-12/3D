import { ToolId } from '../game/types';

export function BrandEmblem({ className = 'w-12 h-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" rx="14" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.5" />
      {/* Road perspective lanes */}
      <path d="M18 52 L28 16 H36 L46 52 Z" fill="#334155" />
      <path d="M32 20 V28 M32 33 V41 M32 45 V50" stroke="#facc15" strokeWidth="2.2" strokeLinecap="round" />
      {/* Water drainage chevron & waves */}
      <path d="M14 40 Q20 35 26 40 T38 40 T50 40" stroke="#38bdf8" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <path d="M14 47 Q20 42 26 47 T38 47 T50 47" stroke="#0284c7" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      {/* Rain drop crest */}
      <path d="M32 10 C32 10 39 18 39 22.5 C39 26.4 35.9 29.5 32 29.5 C28.1 29.5 25 26.4 25 22.5 C25 18 32 10 32 10 Z" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.5" />
      <path d="M29.2 21.8 C29.2 23.6 30.2 25 31.8 25.4" stroke="#e0f2fe" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function ToolIcon({ id, className = 'w-5 h-5' }: { id: ToolId; className?: string }) {
  switch (id) {
    case 'drain':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="4" width="18" height="16" rx="2" fill="#0f172a" stroke="#38bdf8" />
          <line x1="3" y1="9" x2="21" y2="9" stroke="#cbd5e1" />
          <line x1="3" y1="13" x2="21" y2="13" stroke="#cbd5e1" />
          <line x1="3" y1="17" x2="21" y2="17" stroke="#cbd5e1" />
          <line x1="12" y1="4" x2="12" y2="20" stroke="#94a3b8" />
        </svg>
      );
    case 'pipe':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 10 H12 V18 H21" stroke="#818cf8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="10" r="2.2" fill="#38bdf8" stroke="#e0e7ff" strokeWidth="1" />
          <path d="M6 10 H9 M15 18 H18" stroke="#38bdf8" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'pump':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="14" width="18" height="6" rx="1" fill="#334155" stroke="#f59e0b" />
          <circle cx="12" cy="10" r="5" fill="#1e293b" stroke="#fbbf24" />
          <path d="M12 6 V14 M8 10 H16" stroke="#f59e0b" strokeLinecap="round" />
          <path d="M17 10 H21 V6" stroke="#38bdf8" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'retention':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 8 L6 18 H18 L21 8" stroke="#10b981" strokeWidth="2.2" fill="#064e3b" />
          <path d="M5.5 13 Q9 11 12 13 T18.5 13" stroke="#38bdf8" strokeWidth="2.2" fill="none" />
          <path d="M6.5 16 H17.5" stroke="#0ea5e9" strokeWidth="1.6" />
        </svg>
      );
    case 'permeable':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="5" width="18" height="14" rx="2" fill="#134e4a" stroke="#14b8a6" />
          <circle cx="8" cy="10" r="1.3" fill="#5eead4" stroke="none" />
          <circle cx="12" cy="10" r="1.3" fill="#5eead4" stroke="none" />
          <circle cx="16" cy="10" r="1.3" fill="#5eead4" stroke="none" />
          <circle cx="8" cy="14" r="1.3" fill="#5eead4" stroke="none" />
          <circle cx="12" cy="14" r="1.3" fill="#5eead4" stroke="none" />
          <circle cx="16" cy="14" r="1.3" fill="#5eead4" stroke="none" />
        </svg>
      );
    case 'barrier':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="13" width="6" height="5" rx="2" fill="#c2aa82" stroke="#78350f" />
          <rect x="9" y="13" width="6" height="5" rx="2" fill="#c2aa82" stroke="#78350f" />
          <rect x="15" y="13" width="6" height="5" rx="2" fill="#c2aa82" stroke="#78350f" />
          <rect x="6" y="8" width="6" height="5" rx="2" fill="#d6c09a" stroke="#78350f" />
          <rect x="12" y="8" width="6" height="5" rx="2" fill="#d6c09a" stroke="#78350f" />
          <line x1="4" y1="5" x2="20" y2="5" stroke="#f97316" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'clear':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 7 H19 M9 7 V5 H15 V7 M7 7 L8 19 H16 L17 7" stroke="#ef4444" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 11 V15 M14 11 V15" stroke="#fca5a5" strokeLinecap="round" />
        </svg>
      );
  }
}
