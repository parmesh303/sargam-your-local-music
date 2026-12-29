import { ImageResponse } from "next/og";
import { EqualizerTile } from "@/components/ui/app-icon";

const VARIANTS: Record<string, { size: number; maskable: boolean }> = {
  "192": { size: 192, maskable: false },
  "512": { size: 512, maskable: false },
  "maskable-512": { size: 512, maskable: true },
};

/** PNG icons for the web app manifest (Android home screen / installable app). */
export async function GET(_req: Request, ctx: RouteContext<"/app-icon/[variant]">) {
  const { variant } = await ctx.params;
  const v = VARIANTS[variant];
  if (!v) return new Response("Not found", { status: 404 });
  // Maskable icons must keep artwork inside the central 80% safe zone and fill the canvas edge-to-edge.
  return new ImageResponse(
    <EqualizerTile size={v.size} padding={v.maskable ? 0.24 : 0.16} rounded={!v.maskable} />,
    {
      width: v.size,
      height: v.size,
      headers: { "Cache-Control": "public, max-age=31536000, immutable" },
    },
  );
}
