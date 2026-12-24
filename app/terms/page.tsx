import { Metadata } from "next";
import { OG_IMAGE } from "@/lib/seo";
import TermsContent from "./TermsContent";

export const metadata: Metadata = {
  title: "Términos de Servicio | Pomodoro Chibcha",
  description:
    "Términos y condiciones para el uso de Pomodoro Chibcha, disponibles en español, inglés, francés, japonés y portugués.",
  alternates: {
    canonical: "https://pomodoro.chibcha.club/terms",
  },
  // Página legal: visible para usuarios, fuera de los resultados de Google.
  robots: { index: false, follow: true },
  openGraph: {
    title: "Términos de Servicio | Pomodoro Chibcha",
    description:
      "Términos y condiciones para el uso de Pomodoro Chibcha, disponibles en español, inglés, francés, japonés y portugués.",
    url: "https://pomodoro.chibcha.club/terms",
    siteName: "Pomodoro Chibcha",
    locale: "es_CO",
    type: "website",
    images: [OG_IMAGE],
  },
};

export default function TermsOfService() {
  return <TermsContent />;
}
