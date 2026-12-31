"use client";

import { useState } from "react";
import { addHours, format, parseISO, startOfHour } from "date-fns";
import { es } from "date-fns/locale/es";
import { AlarmClock, AlarmClockPlus, Check, Trash2, X } from "lucide-react";
import { setTaskAlarm, useAndroidAlarms } from "@/lib/androidApp";
import { dueDay } from "@/lib/dates";

// La fila completa se puede arrastrar: aquí dentro los toques son de los campos.
const stopDrag = {
  onMouseDown: (e: React.SyntheticEvent) => e.stopPropagation(),
  onTouchStart: (e: React.SyntheticEvent) => e.stopPropagation(),
  onKeyDown: (e: React.SyntheticEvent) => e.stopPropagation(),
};

const LOCAL_FORMAT = "yyyy-MM-dd'T'HH:mm";

/** Alarma propia de una tarea. Sólo aparece dentro de la app Android. */
export default function TaskAlarm({
  taskId,
  due,
}: {
  taskId: string;
  due?: string;
}) {
  const alarms = useAndroidAlarms();
  // null = cerrado; si no, el valor del campo de fecha y hora.
  const [draft, setDraft] = useState<string | null>(null);
  if (!alarms?.settings.tasks) return null;

  const current = alarms.taskAlarms[taskId];

  const open = () => {
    const nextHour = addHours(startOfHour(new Date()), 1);
    setDraft(
      current ??
        (due && parseISO(dueDay(due)) > new Date()
          ? `${dueDay(due)}T${alarms.settings.taskTime || "09:00"}`
          : format(nextHour, LOCAL_FORMAT)),
    );
  };

  const save = (at: string | null) => {
    setTaskAlarm(taskId, at);
    setDraft(null);
  };

  if (draft === null) {
    return (
      <button
        type="button"
        {...stopDrag}
        onClick={open}
        className={`mt-1 inline-flex items-center gap-1.5 rounded-lg py-1.5 pr-2 text-xs ${current ? "text-blue-300" : "text-gray-500"}`}
      >
        {current ? (
          <>
            <AlarmClock className="size-4" />
            {format(parseISO(current), "EEE d MMM, h:mm a", { locale: es })}
          </>
        ) : (
          <>
            <AlarmClockPlus className="size-4" />
            Poner alarma
          </>
        )}
      </button>
    );
  }

  const isPast = !draft || parseISO(draft) <= new Date();

  return (
    <div {...stopDrag} className="mt-2 space-y-1">
      <div className="flex flex-wrap items-center gap-1">
        <input
          type="datetime-local"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="Fecha y hora de la alarma"
          className="w-full rounded-lg bg-neutral-700/60 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 calendar-picker-indicator-white"
        />
        <button
          type="button"
          onClick={() => save(draft)}
          disabled={isPast}
          aria-label="Guardar alarma"
          className="rounded-lg p-2 text-green-400 disabled:opacity-40"
        >
          <Check className="size-5" />
        </button>
        {current && (
          <button
            type="button"
            onClick={() => save(null)}
            aria-label="Quitar alarma"
            className="rounded-lg p-2 text-red-400"
          >
            <Trash2 className="size-5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setDraft(null)}
          aria-label="Cancelar"
          className="rounded-lg p-2 text-gray-400"
        >
          <X className="size-5" />
        </button>
      </div>
      {isPast && (
        <p className="text-xs text-amber-300">Elige una hora que no haya pasado.</p>
      )}
    </div>
  );
}
