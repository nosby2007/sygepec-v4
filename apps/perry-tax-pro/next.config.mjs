/** @type {import('next').NextConfig} */
const nextConfig = {
  // Pages depend on the user's session cookie, so render at request time.
  experimental: { agentUpgrade: "security" },
  turbopack: { root: import.meta.dirname },
  output: "standalone",
  poweredByHeader: false,
  // Short, shareable addresses for the local business directory (flyers, QR codes, social posts).
  async redirects() {
    return [
      { source: "/directory", destination: "/business/directory", permanent: true },
      { source: "/annuaire", destination: "/business/directory", permanent: true },
      { source: "/local", destination: "/business/directory", permanent: false },
      { source: "/perry", destination: "/business/directory/perry-ga", permanent: false },
      { source: "/warner-robins", destination: "/business/directory/warner-robins-ga", permanent: false },
      { source: "/directory/:city", destination: "/business/directory/:city", permanent: true },
      { source: "/directory/:city/:category", destination: "/business/directory/:city/:category", permanent: true },
    ];
  },
  async headers() {
    const development = process.env.NODE_ENV !== "production";
    const policy = (connect) => [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' https://bzrcdn.openai.com${development ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://bzr.openai.com",
      "font-src 'self' data:",
      `connect-src 'self' https://bzr.openai.com https://bzrcdn.openai.com${connect}`,
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "upgrade-insecure-requests",
    ].join("; ");
    const csp = policy("");
    // Video call pages, and only those, may use the camera and microphone and reach Twilio.
    const callHeaders = [
      { key: "Content-Security-Policy", value: policy(" https://*.twilio.com wss://*.twilio.com") },
      { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=()" },
    ];
    return [{
      source: "/:path*",
      headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        ...(development ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
      ],
    },
    // Later entries override earlier ones for the same header.
    { source: "/portal/appointments/:id/call", headers: callHeaders },
    { source: "/admin/appointments/:id/call", headers: callHeaders },
    // Only Explore, the home page and the service search may ask for the position (Near me, lib/geo.js).
    ...["/m/client", "/", "/find"].map((source) => ({ source, headers: [{ key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=()" }] }))];
  },
};

export default nextConfig;
