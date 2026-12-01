import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "YemekKapımda",
    short_name: "YemekKapımda",
    description: "Haftalık Anadolu ev yemeği aboneliği",
    start_url: "/menu",
    display: "standalone",
    background_color: "#f6efe4",
    theme_color: "#b23a2f",
    lang: "tr",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
