import { ImageResponse } from "next/og";
import { MARK_PATH } from "@/components/site/logo";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Full-bleed square: iOS applies its own corner mask.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#F5C400",
        }}
      >
        <svg width="180" height="180" viewBox="0 0 32 32">
          <path d={MARK_PATH} fill="#15171A" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
