import { parseISO } from "date-fns";

/*
 * Google Tasks sólo guarda el día de vencimiento y lo devuelve como medianoche
 * UTC ("2026-12-31T00:00:00.000Z"). Convertir ese instante a la hora local
 * corría la fecha un día hacia atrás en Colombia (UTC-5), así que siempre se
 * trabaja con la parte del día.
 */

/** Día ("yyyy-mm-dd") de un vencimiento de Google Tasks. */
export function dueDay(due: string): string {
  return due.slice(0, 10);
}

/** Vencimiento como fecha local, para mostrarlo o compararlo con hoy. */
export function parseDue(due: string): Date {
  return parseISO(dueDay(due));
}

/** Valor de un <input type="date"> en el formato que espera Google Tasks. */
export function dueFromDay(day: string): string {
  return `${day}T00:00:00.000Z`;
}
