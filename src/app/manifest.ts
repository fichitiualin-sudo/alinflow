import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "AlinFlow",
    short_name: "AlinFlow",
    description: "Klímaszerelési munkák, időpontok és ügyféladatok egy helyen.",
    lang: "hu",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#08111f",
    background_color: "#08111f",
    icons: [
      { src: "/icons/alinflow-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/alinflow-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
