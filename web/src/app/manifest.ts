import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "YemekKapımda",
    short_name: "YemekKapımda",
    description: "Haftalık Anadolu ev yemeği aboneliği",
    start_url: "/app",
    display: "standalone",
    background_color: "#f2f3ef",
    theme_color: "#121411",
    lang: "tr",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
