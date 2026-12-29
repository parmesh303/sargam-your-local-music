import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Stroke({ size = 20, children, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {children}
    </svg>
  );
}

function Fill({ size = 20, children, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      {children}
    </svg>
  );
}

export const PlayIcon = (p: IconProps) => (
  <Fill {...p}><path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z" /></Fill>
);
export const PauseIcon = (p: IconProps) => (
  <Fill {...p}><rect x="6" y="4" width="4" height="16" rx="1" /><rect x="14" y="4" width="4" height="16" rx="1" /></Fill>
);
export const NextIcon = (p: IconProps) => (
  <Fill {...p}><path d="M5 5.5v13a1 1 0 0 0 1.53.85L16 13.2V18a1 1 0 0 0 2 0V6a1 1 0 0 0-2 0v4.8L6.53 4.65A1 1 0 0 0 5 5.5Z" /></Fill>
);
export const PrevIcon = (p: IconProps) => <NextIcon {...p} style={{ transform: "scaleX(-1)" }} />;
export const HeartIcon = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Stroke {...p} fill={filled ? "currentColor" : "none"}>
    <path d="M12 21s-7.5-4.6-9.5-9.2C1 8.2 3.4 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.6 0 6 3.7 4.5 7.3C19.5 16.4 12 21 12 21Z" />
  </Stroke>
);
export const PlusIcon = (p: IconProps) => <Stroke {...p}><path d="M12 5v14M5 12h14" /></Stroke>;
export const TrashIcon = (p: IconProps) => <Stroke {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></Stroke>;
export const SearchIcon = (p: IconProps) => <Stroke {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></Stroke>;
export const ExploreIcon = (p: IconProps) => <Stroke {...p}><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /></Stroke>;
export const GenresIcon = (p: IconProps) => (
  <Stroke {...p}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></Stroke>
);
export const MicIcon = (p: IconProps) => <Stroke {...p}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></Stroke>;
export const DiscIcon = (p: IconProps) => <Stroke {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.5" /></Stroke>;
export const ClockIcon = (p: IconProps) => <Stroke {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Stroke>;
export const CalendarIcon = (p: IconProps) => <Stroke {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></Stroke>;
export const ListIcon = (p: IconProps) => <Stroke {...p}><path d="M8 6h13M8 12h13M8 18h8M3 6h.01M3 12h.01M3 18h.01" /></Stroke>;
export const QueueIcon = (p: IconProps) => <Stroke {...p}><path d="M3 6h13M3 12h13M3 18h8" /><path d="m17 15 4 3-4 3v-6Z" fill="currentColor" /></Stroke>;
export const ShuffleIcon = (p: IconProps) => <Stroke {...p}><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></Stroke>;
export const RepeatIcon = ({ one, ...p }: IconProps & { one?: boolean }) => (
  <Stroke {...p}>
    <path d="m17 2 4 4-4 4" /><path d="M3 11v-1a4 4 0 0 1 4-4h14" /><path d="m7 22-4-4 4-4" /><path d="M21 13v1a4 4 0 0 1-4 4H3" />
    {one && <text x="12" y="14.5" fontSize="7" textAnchor="middle" fill="currentColor" stroke="none" fontWeight="700">1</text>}
  </Stroke>
);
export const VolumeIcon = ({ muted, ...p }: IconProps & { muted?: boolean }) => (
  <Stroke {...p}>
    <path d="M11 5 6 9H2v6h4l5 4V5Z" fill="currentColor" />
    {muted ? <path d="m22 9-6 6M16 9l6 6" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />}
  </Stroke>
);
export const ChevronDownIcon = (p: IconProps) => <Stroke {...p}><path d="m6 9 6 6 6-6" /></Stroke>;
export const ChevronUpIcon = (p: IconProps) => <Stroke {...p}><path d="m6 15 6-6 6 6" /></Stroke>;
export const ChevronRightIcon = (p: IconProps) => <Stroke {...p}><path d="m9 6 6 6-6 6" /></Stroke>;
export const CloseIcon = (p: IconProps) => <Stroke {...p}><path d="M18 6 6 18M6 6l12 12" /></Stroke>;
export const ExternalIcon = (p: IconProps) => <Stroke {...p}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></Stroke>;
export const MenuIcon = (p: IconProps) => <Stroke {...p}><path d="M4 6h16M4 12h16M4 18h16" /></Stroke>;
export const MusicIcon = (p: IconProps) => <Stroke {...p}><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></Stroke>;
export const FilterIcon = (p: IconProps) => <Stroke {...p}><path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z" /></Stroke>;
export const Spinner = ({ size = 20, className = "" }: { size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={`animate-spin ${className}`} aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" fill="none" />
    <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" />
  </svg>
);
