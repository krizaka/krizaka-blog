import type { MetadataRoute } from "next";
import { PAPER } from "@/lib/paper";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Krizaka Blog",
    description: "The Krizaka story, in chapters you can save and read offline.",
    scope: "/",
    short_name: "Blog",
    start_url: "/en/",
    display: "standalone",
    background_color: PAPER.light,
    theme_color: PAPER.light,
    icons: [
      { src: "/favicon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon1.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon2.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
