"use client";

import { useState } from "react";
import { format, isToday, isTomorrow } from "date-fns";
import { es } from "date-fns/locale/es";
import { AlarmClock, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import {
  fixAlarmPermissions,
  saveAlarmSettings,
  testAlarm,
  useAndroidAlarms,
  type AlarmSettings as Settings,
} from "@/lib/androidApp";

const LEAD_OPTIONS = [0, 5, 10, 15, 30, 60];
const SNOOZE_OPTIONS = [5, 10, 15];

const field =
  "bg-neutral-800 text-white rounded-lg py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50";

function whenLabel(at: number) {
  const date = new Date(at);
  const time = format(date, "h:mm a", { locale: es });
  if (isToday(date)) return `hoy, ${time}`;
  if (isTomorrow(date)) return `mañana, ${time}`;
  return format(date, "EEE d MMM, h:mm a", { locale: es });
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 py-1 text-sm font-medium text-white">
      {label}
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-5 shrink-0 accent-blue-500"
      />
    </label>
  );
}

/** Opciones de la alarma. Sólo aparece dentro de la app Android. */
export default function AlarmSettings() {
  const alarms = useAndroidAlarms();
  const [open, setOpen] = useState(false);
  if (!alarms) return null;

  const { settings, next, notificationsAllowed, fullScreenAllowed } = alarms;
  const update = (changes: Partial<Settings>) =>
    saveAlarmSettings({ ...settings, ...changes });
  const isOff = !settings.meetings && !settings.tasks;

  return (
    <section
      aria-label="Alarmas"
      className="rounded-2xl border border-neutral-800 bg-neutral-900/50"
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-4 text-left"
      >
        <AlarmClock
          className={`size-6 shrink-0 ${isOff ? "text-neutral-500" : "text-blue-400"}`}
        />
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-white">Alarmas</span>
          <span className="block truncate text-sm text-neutral-400">
            {next
              ? `${next.title} · ${whenLabel(next.at)}`
              : isOff
                ? "Desactivadas"
                : "No hay alarmas próximas"}
          </span>
        </span>
        {open ? (
          <ChevronUp className="size-5 shrink-0 text-neutral-400" />
        ) : (
          <ChevronDown className="size-5 shrink-0 text-neutral-400" />
        )}
      </button>

      {(!notificationsAllowed || !fullScreenAllowed) && (
        <div
          role="alert"
          className="mx-4 mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-sm text-amber-100"
        >
          <AlertTriangle className="size-5 shrink-0 text-amber-400" />
          <p className="min-w-40 flex-1">
            {notificationsAllowed
              ? "Falta un permiso para mostrar la alarma con la pantalla bloqueada."
              : "Falta el permiso de notificaciones para poder apagar o posponer la alarma."}
          </p>
          <button
            type="button"
            onClick={fixAlarmPermissions}
            className="rounded-full bg-white px-4 py-2 font-semibold text-zinc-900"
          >
            Dar permiso
          </button>
        </div>
      )}

      {open && (
        <div className="space-y-5 border-t border-neutral-800 p-4">
          <div className="space-y-2">
            <Toggle
              label="Reuniones de Google Calendar"
              checked={settings.meetings}
              onChange={(meetings) => update({ meetings })}
            />
            {settings.meetings && (
              <label className="flex items-center justify-between gap-4 text-sm text-neutral-400">
                Timbrar
                <select
                  value={settings.minutesBefore}
                  onChange={(e) =>
                    update({ minutesBefore: Number(e.target.value) })
                  }
                  className={field}
                >
                  {LEAD_OPTIONS.map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {minutes === 0
                        ? "A la hora de inicio"
                        : `${minutes} min antes`}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="space-y-2">
            <Toggle
              label="Tareas"
              checked={settings.tasks}
              onChange={(tasks) => update({ tasks })}
            />
            {settings.tasks && (
              <>
                <label className="flex items-center justify-between gap-4 text-sm text-neutral-400">
                  Tareas con fecha y sin hora
                  <input
                    type="time"
                    value={settings.taskTime}
                    onChange={(e) => update({ taskTime: e.target.value })}
                    className={`${field} clock-picker-indicator-white`}
                  />
                </label>
                <p className="text-xs text-neutral-500">
                  Suenan a esa hora el día en que vencen; borra la hora para que
                  no suenen. Con la campana de cada tarea eliges una hora
                  exacta.
                </p>
              </>
            )}
          </div>

          <div className="space-y-2">
            <Toggle
              label="Vibrar"
              checked={settings.vibrate}
              onChange={(vibrate) => update({ vibrate })}
            />
            <label className="flex items-center justify-between gap-4 text-sm text-neutral-400">
              Posponer
              <select
                value={settings.snoozeMinutes}
                onChange={(e) =>
                  update({ snoozeMinutes: Number(e.target.value) })
                }
                className={field}
              >
                {SNOOZE_OPTIONS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} min
                  </option>
                ))}
              </select>
            </label>
          </div>

          <button
            type="button"
            onClick={testAlarm}
            className="w-full rounded-lg bg-neutral-800 py-2.5 text-sm font-medium text-white hover:bg-neutral-700"
          >
            Probar alarma (suena en 5 segundos)
          </button>
        </div>
      )}
    </section>
  );
}
