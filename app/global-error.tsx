"use client";

import Image from "next/image";
import { useEffect } from "react";

import { useT } from "@/lib/i18n/use-t";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useT();

  useEffect(() => {
    console.error("[app] global error", error);
    try {
      const body = JSON.stringify({
        kind: "error",
        name: "global_error",
        message: error.message?.slice(0, 500),
        digest: error.digest,
        path: window.location.pathname,
      });
      navigator.sendBeacon?.("/api/client-errors", new Blob([body], { type: "application/json" }));
    } catch {
      // ignore
    }
  }, [error]);

  return (
    <html lang="uz">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#f7f5f0",
          color: "#181714",
        }}
      >
        <div style={{ textAlign: "center", padding: 24 }}>
          <Image
            src="/logotype/android-chrome-192x192.png"
            alt="icone"
            width={96}
            height={96}
            style={{ margin: "0 auto 12px", borderRadius: 10 }}
          />
          <h1 style={{ fontSize: 20, margin: "0 0 8px" }}>{t("error.title")}</h1>
          <p style={{ fontSize: 14, opacity: 0.7, margin: "0 0 20px" }}>{t("error.body")}</p>
          {error.digest ? (
            <p style={{ fontSize: 12, opacity: 0.6, margin: "0 0 16px" }}>
              Error id: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            style={{
              padding: "10px 18px",
              borderRadius: 8,
              border: 0,
              background: "#181714",
              color: "white",
              cursor: "pointer",
            }}
          >
            {t("common.tryAgain")}
          </button>
        </div>
      </body>
    </html>
  );
}
