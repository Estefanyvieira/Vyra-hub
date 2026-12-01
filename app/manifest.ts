import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "VYRA HUB | VYRA Mídia",
    short_name: "VYRA HUB",
    description: "Central de relacionamento e gestão de projetos da VYRA Mídia.",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#09070d",
    theme_color: "#09070d",
    icons: [
      { src: "/icons/vyra-192.svg", sizes: "192x192", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/vyra-512.svg", sizes: "512x512", type: "image/svg+xml", purpose: "any" }
    ]
  };
}
