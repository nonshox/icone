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
    background_color: "#ffffff",
    theme_color: "#000000",
    lang: "uz",
    categories: ["lifestyle", "beauty"],
    icons: [
      {
        src: "/logotype/favicon-48x48.png",
        sizes: "48x48",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/logotype/favicon-96x96.png",
        sizes: "96x96",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/logotype/favicon-144x144.png",
        sizes: "144x144",
        type: "image/png",
        purpose: "any",
      },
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
