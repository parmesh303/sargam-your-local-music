// Shared geometry/colours for the standalone equalizer app icon (favicon, Apple touch icon, PWA icons).
export const ICON_BG = "#1E1B19";
export const ICON_FG = "#F26B3A";

/** Bar silhouette of the Sargam mark in a 600x600 box. */
export const ICON_BARS = [
  { x: 31, y: 208, h: 188 },
  { x: 126, y: 143, h: 316 },
  { x: 221, y: 78, h: 444 },
  { x: 316, y: 143, h: 316 },
  { x: 411, y: 208, h: 188 },
  { x: 506, y: 143, h: 316 },
];

/**
 * Equalizer tile for `next/og` ImageResponse.
 * @param padding fraction of the canvas kept clear around the bars (use ~0.2 for maskable icons)
 */
export function EqualizerTile({ size, padding = 0.16, rounded = true }: { size: number; padding?: number; rounded?: boolean }) {
  const inner = Math.round(size * (1 - padding * 2));
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: ICON_BG,
        borderRadius: rounded ? size * 0.22 : 0,
      }}
    >
      <svg width={inner} height={inner} viewBox="0 0 600 600">
        {ICON_BARS.map((b) => (
          <rect key={b.x} x={b.x} y={b.y} width={62} height={b.h} rx={31} fill={ICON_FG} />
        ))}
      </svg>
    </div>
  );
}
