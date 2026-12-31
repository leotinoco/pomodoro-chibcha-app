"use client";

import { signIn, useSession } from "next-auth/react";

const primary =
  "block w-full rounded-full bg-white px-5 py-3 text-sm font-semibold text-zinc-900 hover:bg-zinc-100 transition-colors";

export default function MobileLogin({ challenge }: { challenge: string }) {
  const { data: session, status } = useSession();
  const login = () =>
    signIn("google", { callbackUrl: window.location.href });

  if (status === "loading") {
    return <p className="text-sm text-zinc-400">Cargando…</p>;
  }

  if (!session || session.error) {
    return (
      <>
        <p className="text-sm text-zinc-400">
          Inicia sesión con Google para ver tus tareas y reuniones en la app.
        </p>
        <button type="button" onClick={login} className={primary}>
          Continuar con Google
        </button>
      </>
    );
  }

  return (
    <>
      <p className="text-sm text-zinc-400">
        Vas a abrir la app con la cuenta{" "}
        <strong className="text-zinc-200">
          {session.user?.email ?? session.user?.name}
        </strong>
        .
      </p>
      {/* <a> y no <Link>: la ruta responde con un intent de Android y no debe
          precargarse. */}
      <a
        href={`/api/mobile/code?challenge=${challenge}`}
        className={primary}
      >
        Continuar en la app
      </a>
      <button
        type="button"
        onClick={login}
        className="text-sm text-zinc-400 underline hover:text-zinc-200"
      >
        Usar otra cuenta
      </button>
    </>
  );
}
