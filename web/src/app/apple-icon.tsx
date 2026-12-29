import { ImageResponse } from "next/og";
import { EqualizerTile } from "@/components/ui/app-icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS applies its own rounded mask, so the tile is drawn square.
export default function AppleIcon() {
  return new ImageResponse(<EqualizerTile size={180} padding={0.18} rounded={false} />, size);
}
