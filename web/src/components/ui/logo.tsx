import type { SVGProps } from "react";

const BARS = [
  { x: 31, y: 208, h: 188, fill: "#3DDC74" },
  { x: 126, y: 143, h: 316, fill: "#FFD84D" },
  { x: 221, y: 78, h: 444, fill: "#F7772E" },
  { x: 316, y: 143, h: 316, fill: "#EE365E" },
  { x: 411, y: 208, h: 188, fill: "#5B1A7F" },
  { x: 506, y: 143, h: 316, fill: "#1FC6F5" },
];

/** Sargam sound-wave mark; pass `mono` to draw every bar in the current text colour. */
export function SargamLogo({ size = 28, mono = false, ...props }: SVGProps<SVGSVGElement> & { size?: number; mono?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 600 600" role="img" aria-label="Sargam" {...props}>
      {BARS.map((b) => (
        <rect key={b.fill} x={b.x} y={b.y} width={62} height={b.h} rx={31} fill={mono ? "currentColor" : b.fill} />
      ))}
    </svg>
  );
}
