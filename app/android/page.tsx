import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { OG_IMAGE } from "@/lib/seo";

const TITLE = "App para Android | Pomodoro Chibcha";
const DESCRIPTION =
  "Descarga Pomodoro Chibcha para Android: suena como un despertador antes de tus reuniones y tareas, aunque el celular esté bloqueado.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "https://pomodoro.chibcha.club/android" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "https://pomodoro.chibcha.club/android",
    siteName: "Pomodoro Chibcha",
    locale: "es_CO",
    type: "website",
    images: [OG_IMAGE],
  },
};

const STEPS = [
  "Toca «Descargar» desde el celular y abre el archivo cuando termine.",
  "Android pedirá permiso para instalar apps desde el navegador: acéptalo y vuelve atrás. El aviso aparece porque la app no viene de Play Store.",
  "Abre Pomodoro Chibcha, inicia sesión con Google y permite las notificaciones.",
  "En «Alarmas», toca «Probar alarma» y bloquea la pantalla: debe sonar a los 5 segundos.",
];

const XIAOMI_SETTINGS = [
  ["Inicio automático", "activado"],
  ["Ahorro de batería", "«Sin restricciones»"],
  [
    "Otros permisos",
    "permite mostrar en la pantalla de bloqueo y abrir ventanas en segundo plano",
  ],
];

export default function AndroidAppPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-300 font-sans px-4 py-8 sm:py-16">
      <main className="max-w-2xl mx-auto space-y-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="size-5" />
          <span>Volver al tablero</span>
        </Link>

        <header className="space-y-5">
          <Image
            src="/logo-pomodoro-128.webp"
            alt=""
            width={64}
            height={64}
            unoptimized
          />
          <h1 className="text-3xl sm:text-4xl font-semibold text-white text-balance">
            Pomodoro Chibcha para Android
          </h1>
          <p className="text-lg leading-relaxed">
            Suena como un despertador antes de tus reuniones y a la hora de tus
            tareas, aunque la app esté cerrada, el celular bloqueado o sin
            internet.
          </p>
          <a
            href="/pomodoro-chibcha.apk"
            download
            className="inline-flex items-center gap-2.5 px-6 py-3 bg-white text-zinc-900 rounded-full font-semibold hover:bg-zinc-100 transition-colors"
          >
            <Download className="size-5" aria-hidden="true" />
            Descargar para Android
          </a>
          <p className="text-sm text-zinc-400">
            Versión 1.0.0 · 2,3 MB · Android 8 o posterior. No está disponible
            para iPhone.
          </p>
        </header>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">Cómo instalarla</h2>
          <ol className="list-decimal pl-6 space-y-3 leading-relaxed marker:text-zinc-500">
            {STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-white">
            Si tienes un Xiaomi, Redmi o POCO
          </h2>
          <p className="leading-relaxed">
            Estos celulares suelen cerrar las apps en segundo plano y la alarma
            podría no sonar. Mantén presionado el ícono de la app, entra en
            «Información de la aplicación» y ajusta esto (los nombres pueden
            variar):
          </p>
          <ul className="list-disc pl-6 space-y-2 leading-relaxed marker:text-zinc-500">
            {XIAOMI_SETTINGS.map(([name, value]) => (
              <li key={name}>
                <strong className="text-white">{name}:</strong> {value}.
              </li>
            ))}
          </ul>
          <p className="leading-relaxed">
            En Huawei, Oppo, Vivo y algunos Samsung conviene revisar también el
            inicio automático y la batería.
          </p>
        </section>

        <p className="text-sm text-zinc-400">
          Qué guarda la app en tu celular:{" "}
          <Link href="/privacy" className="underline hover:text-white">
            Política de Privacidad
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
