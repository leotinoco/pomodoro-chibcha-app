import type { CreateTypes, Options } from "canvas-confetti";

let fire: Promise<CreateTypes> | undefined;

/** El confeti se descarga la primera vez que se usa, no al abrir la página. */
export function confetti(options: Options) {
  // Sin worker: la librería lo crea desde un blob: y la CSP lo bloquea.
  fire ??= import("canvas-confetti").then(({ default: lib }) =>
    lib.create(undefined, { useWorker: false, resize: true }),
  );
  fire
    .then((launch) => launch(options))
    .catch(() => {
      // Es decorativo: sin red no se muestra, pero se reintenta la próxima vez.
      fire = undefined;
    });
}
