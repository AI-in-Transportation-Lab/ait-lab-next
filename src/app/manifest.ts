import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AIT Lab, Texas State University",
    short_name: "AIT Lab",
    description:
      "Artificial Intelligence in Transportation lab at Texas State University.",
    start_url: "/",
    display: "standalone",
    background_color: "#F4F5F3",
    theme_color: "#0c0d0f",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
