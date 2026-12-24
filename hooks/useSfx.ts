"use client";

import { useCallback, useEffect, useRef } from "react";

export type SfxType = "start" | "break" | "longBreak";

const SFX_FILES: Record<SfxType, string> = {
  start: "/audio/start.mp3",
  break: "/audio/break.mp3",
  longBreak: "/audio/long-break.mp3",
};

type PlayOptions = {
  volume?: number;
  retries?: number;
  onDuckingChange?: (isDucking: boolean) => void;
};

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function isNotAllowedError(error: unknown) {
  const name = (error as { name?: string } | null)?.name;
  return name === "NotAllowedError" || name === "NotSupportedError";
}

function waitForCanPlay(audio: HTMLAudioElement, timeoutMs: number) {
  if (audio.readyState >= 2) return Promise.resolve();

  return new Promise<void>((resolve, reject) => {
    let done = false;

    const onReady = () => {
      if (done) return;
      done = true;
      cleanup();
      resolve();
    };

    const onError = () => {
      if (done) return;
      done = true;
      cleanup();
      reject(new Error("Audio load error"));
    };

    const timer = window.setTimeout(() => {
      if (done) return;
      done = true;
      cleanup();
      resolve();
    }, timeoutMs);

    const cleanup = () => {
      window.clearTimeout(timer);
      audio.removeEventListener("canplaythrough", onReady);
      audio.removeEventListener("canplay", onReady);
      audio.removeEventListener("loadeddata", onReady);
      audio.removeEventListener("error", onError);
    };

    audio.addEventListener("canplaythrough", onReady, { once: true });
    audio.addEventListener("canplay", onReady, { once: true });
    audio.addEventListener("loadeddata", onReady, { once: true });
    audio.addEventListener("error", onError, { once: true });
    audio.load();
  });
}

export function useSfx() {
  const audioByTypeRef = useRef<Map<SfxType, HTMLAudioElement>>(new Map());
  const availabilityRef = useRef<Record<SfxType, boolean>>({
    start: true,
    break: true,
    longBreak: true,
  });
  const unlockRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    for (const type of Object.keys(SFX_FILES) as SfxType[]) {
      const audio = new Audio();
      audio.preload = "none";
      audio.src = SFX_FILES[type];
      audio.addEventListener(
        "error",
        () => {
          availabilityRef.current[type] = false;
        },
        { once: true },
      );
      audioByTypeRef.current.set(type, audio);
    }

    // Las alarmas se descargan cuando la página ya cargó, para no competir
    // con ella. Si hacen falta antes, waitForCanPlay las pide al momento.
    const preload = () => {
      for (const audio of audioByTypeRef.current.values()) {
        if (audio.readyState > 0) continue;
        audio.preload = "auto";
        audio.load();
      }
    };
    let timer: number | undefined;
    const schedule = () => {
      timer = window.setTimeout(preload, 2000);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", schedule);
    };
  }, []);

  const runUnlock = useCallback(async () => {
    const audio = audioByTypeRef.current.get("start");
    if (!audio) return;

    const prevVolume = audio.volume;
    try {
      audio.volume = 0;
      await waitForCanPlay(audio, 1200);
      await audio.play();
      audio.pause();
      audio.currentTime = 0;
    } catch {
    } finally {
      audio.volume = prevVolume;
    }
  }, []);

  const unlock = useCallback(() => {
    unlockRef.current ??= runUnlock();
    return unlockRef.current;
  }, [runUnlock]);

  useEffect(() => {
    const handler = () => {
      void unlock();
      window.removeEventListener("pointerdown", handler, true);
    };
    window.addEventListener("pointerdown", handler, true);
    return () => window.removeEventListener("pointerdown", handler, true);
  }, [unlock]);

  const play = useCallback(
    async (type: SfxType, options?: PlayOptions) => {
      const audio = audioByTypeRef.current.get(type);
      if (!audio) return false;
      if (!availabilityRef.current[type]) return false;

      // El desbloqueo reproduce y pausa "start" en silencio: si aún está en
      // curso, pausaría también el sonido real.
      await unlockRef.current;

      const volume = options?.volume ?? 1;
      const retries = options?.retries ?? 2;

      options?.onDuckingChange?.(true);

      let lastError: unknown;
      for (let attempt = 0; attempt <= retries; attempt++) {
        try {
          await waitForCanPlay(audio, 1500);
          audio.pause();
          audio.currentTime = 0;
          audio.volume = volume;

          audio.onended = () => {
            options?.onDuckingChange?.(false);
          };

          await audio.play();
          return true;
        } catch (error) {
          lastError = error;
          if (isNotAllowedError(error)) {
            await unlock();
          }
          await delay(250 * (attempt + 1) ** 2);
        }
      }

      options?.onDuckingChange?.(false);

      if (process.env.NODE_ENV !== "production") {
        console.error("Error playing SFX:", type, lastError);
      }

      return false;
    },
    [unlock],
  );

  return { play, unlock };
}
