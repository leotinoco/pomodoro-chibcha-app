import { useSyncExternalStore } from "react";
import { signIn } from "next-auth/react";
import type { CalendarEvent } from "@/types/calendar";

/*
 * Puente con la app Android (carpeta android/). La app inyecta
 * `window.ChibchaAndroid` sólo en este origen; en un navegador normal no
 * existe y todo lo de este archivo queda inactivo.
 *
 * Las opciones y las alarmas se guardan en el teléfono, no en la web: así
 * suenan con la app cerrada y sin internet.
 */

export interface AlarmSettings {
  meetings: boolean;
  minutesBefore: number;
  tasks: boolean;
  /** Hora ("HH:mm") para tareas con fecha pero sin alarma propia; "" = no suenan. */
  taskTime: string;
  vibrate: boolean;
  snoozeMinutes: number;
}

export interface AlarmState {
  settings: AlarmSettings;
  /** Alarmas puestas a mano: id de tarea → "yyyy-MM-ddTHH:mm" en hora local. */
  taskAlarms: Record<string, string>;
  notificationsAllowed: boolean;
  fullScreenAllowed: boolean;
  next: { title: string; at: number } | null;
}

interface AlarmTask {
  id: string;
  title: string;
  due?: string;
}

/** Cada parte es opcional: la app conserva la última que recibió. */
interface AlarmData {
  events?: Pick<CalendarEvent, "id" | "summary" | "start">[];
  tasks?: AlarmTask[];
  localTasks?: AlarmTask[];
  doneEvents?: string[];
}

type Message =
  | { type: "hello" | "login" | "signedOut" | "test" | "fixPermissions" }
  | ({ type: "sync" } & AlarmData)
  | { type: "settings"; settings: AlarmSettings }
  | { type: "taskAlarm"; id: string; at: string | null };

interface Bridge {
  postMessage(message: string): void;
  onmessage: ((event: { data: string }) => void) | null;
}

function getBridge(): Bridge | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as { ChibchaAndroid?: Bridge }).ChibchaAndroid;
}

function send(message: Message) {
  getBridge()?.postMessage(JSON.stringify(message));
}

let state: AlarmState | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  const bridge = getBridge();
  listeners.add(listener);
  if (bridge && !bridge.onmessage) {
    bridge.onmessage = (event) => {
      state = JSON.parse(event.data) as AlarmState;
      listeners.forEach((notify) => notify());
    };
    send({ type: "hello" });
  }
  return () => {
    listeners.delete(listener);
  };
}

/** Estado de las alarmas, o null fuera de la app Android. */
export function useAndroidAlarms(): AlarmState | null {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => null,
  );
}

const noSubscription = () => () => {};

/** Si la web se está viendo dentro de la app Android. */
export function useInAndroidApp(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => getBridge() !== undefined,
    () => false,
  );
}

export const syncAlarms = (data: AlarmData) => {
  // Sólo lo necesario para la alarma: ni descripciones ni enlaces.
  send({
    type: "sync",
    ...data,
    events: data.events?.map(({ id, summary, start }) => ({
      id,
      summary,
      start,
    })),
    tasks: data.tasks?.map(({ id, title, due }) => ({ id, title, due })),
    localTasks: data.localTasks?.map(({ id, title, due }) => ({
      id,
      title,
      due,
    })),
  });
};

export const saveAlarmSettings = (settings: AlarmSettings) =>
  send({ type: "settings", settings });

export const setTaskAlarm = (id: string, at: string | null) =>
  send({ type: "taskAlarm", id, at });

export const testAlarm = () => send({ type: "test" });

export const fixAlarmPermissions = () => send({ type: "fixPermissions" });

/** Borra del teléfono las alarmas de la cuenta de Google al cerrar sesión. */
export const clearAccountAlarms = () => send({ type: "signedOut" });

/** Google no admite iniciar sesión en un WebView: la app abre el navegador. */
export function startSignIn() {
  if (getBridge()) send({ type: "login" });
  else void signIn("google");
}
