import type { NextConfig } from "next";

// Next.js dev server needs eval for HMR; production must not allow it.
const scriptSrc = [
  "script-src 'self' 'unsafe-inline'",
  process.env.NODE_ENV === "development" ? "'unsafe-eval'" : "",
  "https://www.googletagmanager.com https://www.google-analytics.com",
]
  .filter(Boolean)
  .join(" ");

const nextConfig: NextConfig = {
  images: {
    // Sólo las fotos de perfil de Google (/a/… y el formato antiguo /a-/…).
    // En lh3.googleusercontent.com cualquiera puede alojar imágenes, y el
    // optimizador descargaría desde el servidor lo que coincida con el patrón.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/a/**",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/a-/**",
      },
    ],
  },
  async headers() {
    return [
      {
        // Audio e imágenes de /public: sin esto se revalidaban en cada visita.
        source: "/:path*.(mp3|avif|webp|png|jpg)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
      {
        // Siempre se descarga y con la versión vigente, no una de la caché.
        source: "/pomodoro-chibcha.apk",
        headers: [
          { key: "Content-Type", value: "application/vnd.android.package-archive" },
          { key: "Content-Disposition", value: 'attachment; filename="pomodoro-chibcha.apk"' },
          { key: "Cache-Control", value: "public, max-age=0, must-revalidate" },
        ],
      },
      {
        // Datos personales del usuario: nunca en cachés compartidas ni en disco.
        source: "/api/:path(tasks|calendar)",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "0",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              scriptSrc,
              "style-src 'self' 'unsafe-inline'",
              // GA4 recolecta en subdominios regionales (region1.google-analytics.com,
              // *.analytics.google.com). Las APIs de Google sólo se llaman
              // desde el servidor, así que el navegador no necesita acceso.
              "img-src 'self' data: blob: https://lh3.googleusercontent.com https://*.google-analytics.com https://*.googletagmanager.com",
              "font-src 'self'",
              "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
              "media-src 'self' blob:",
              "object-src 'none'",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              // NextAuth puede redirigir un POST de /api/auth/signin/* hacia Google OAuth.
              "form-action 'self' https://accounts.google.com",
            ].join("; "),
          },
          {
            // El dictado por voz de tareas y eventos necesita el micrófono en
            // este mismo origen; con microphone=() el navegador lo bloqueaba.
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=()",
          },
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
