import type { MetadataRoute } from "next";

/** Generated at /manifest.webmanifest by Next.js. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "icone",
    short_name: "icone",
    description: "Book trusted barbers in Tashkent. Simple booking, clear schedules, no calls.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f7f5f0",
    theme_color: "#0f0f10",
    lang: "uz",
    categories: ["lifestyle", "beauty"],
    icons: [
      {
        src: "/logotype/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/logotype/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
    shortcuts: [
      {
        name: "Book",
        short_name: "Book",
        url: "/book",
        description: "Find a barber and book a visit",
      },
      {
        name: "My visits",
        short_name: "Visits",
        url: "/bookings",
        description: "See your upcoming visits",
      },
    ],
  };
}
