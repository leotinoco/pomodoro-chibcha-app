import type { Metadata } from "next";
import { CHALLENGE_PATTERN } from "@/lib/mobileAuth";
import MobileLogin from "./MobileLogin";

export const metadata: Metadata = {
  title: "Conectar la app - Pomodoro Chibcha",
  robots: { index: false, follow: false },
};

export default async function MobileLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ challenge?: string | string[] }>;
}) {
  const { challenge } = await searchParams;
  const valid =
    typeof challenge === "string" && CHALLENGE_PATTERN.test(challenge);

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-200 flex items-center justify-center p-6 font-sans">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900/60 p-6 text-center space-y-5">
        <h1 className="text-xl font-semibold text-white">Pomodoro Chibcha</h1>
        {valid ? (
          <MobileLogin challenge={challenge} />
        ) : (
          <p className="text-sm text-zinc-400">
            Abre esta página desde el botón de inicio de sesión de la app.
          </p>
        )}
      </div>
    </main>
  );
}
