/** Error de la API propia. `userMessage` ya viene redactado para el usuario. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly userMessage?: string,
  ) {
    super(userMessage ?? `HTTP ${status}`);
    this.name = "ApiError";
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message = (data as { error?: unknown } | null)?.error;
    throw new ApiError(
      response.status,
      typeof message === "string" && message ? message : undefined,
    );
  }

  return data as T;
}

const inFlight = new Map<string, Promise<unknown>>();

/**
 * GET que comparte la petición en curso: al abrir la app, el panel y la lista
 * de tareas piden el calendario a la vez y basta con consultarlo una vez.
 */
export function apiGet<T>(url: string): Promise<T> {
  const pending = inFlight.get(url);
  if (pending) return pending as Promise<T>;

  const promise = request<T>(url).finally(() => inFlight.delete(url));
  inFlight.set(url, promise);
  return promise;
}

export function apiSend<T = unknown>(
  method: "POST" | "PATCH",
  url: string,
  body: unknown,
): Promise<T> {
  return request<T>(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
