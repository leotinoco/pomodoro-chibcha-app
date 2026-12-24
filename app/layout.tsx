import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/Providers";
import { Analytics } from "@/components/Analytics";
import { OG_IMAGE } from "@/lib/seo";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://pomodoro.chibcha.club"),
  title: "Pomodoro Chibcha - Focus & Productivity",
  description:
    "Boost your productivity with Pomodoro Chibcha. Features include a customizable Pomodoro timer, Google Tasks & Calendar integration, and ambient sounds for deep focus.",
  keywords: ["pomodoro", "productivity", "google tasks", "google calendar", "focus", "study timer", "lofi"],
  authors: [{ name: "Chibcha Club", url: "https://chibcha.club" }],
  icons: {
    icon: { url: "/icon-96.png", type: "image/png", sizes: "96x96" },
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: "Pomodoro Chibcha - Focus & Productivity",
    description:
      "Boost your productivity with Pomodoro Chibcha. Features include a customizable Pomodoro timer, Google Tasks & Calendar integration, and ambient sounds for deep focus.",
    url: "https://pomodoro.chibcha.club",
    siteName: "Pomodoro Chibcha",
    images: [OG_IMAGE],
    locale: "es_CO",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Pomodoro Chibcha - Focus & Productivity",
    description:
      "Boost your productivity with Pomodoro Chibcha. Features include a customizable Pomodoro timer, Google Tasks & Calendar integration, and ambient sounds for deep focus.",
    images: [OG_IMAGE],
  },
  alternates: {
    canonical: "https://pomodoro.chibcha.club",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Pomodoro Chibcha",
  applicationCategory: "ProductivityApplication",
  operatingSystem: "Web",
  url: "https://pomodoro.chibcha.club",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "USD",
  },
  description:
    "A comprehensive productivity tool combining Pomodoro technique, task management, and calendar integration.",
  image:
    "https://pomodoro.chibcha.club/online-pomodoro-google-integration.png",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        suppressHydrationWarning
      >
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <Providers>{children}</Providers>
        {process.env.NEXT_PUBLIC_GA_ID && <Analytics gaId={process.env.NEXT_PUBLIC_GA_ID} />}
      </body>
    </html>
  );
}
