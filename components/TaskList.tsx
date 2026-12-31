"use client";

import {
  useEffect,
  useState,
  useRef,
  useLayoutEffect,
  useCallback,
} from "react";
import { useSession } from "next-auth/react";
import { format, isToday, isTomorrow, isPast, parseISO } from "date-fns";
import {
  CheckCircle2,
  Circle,
  Loader2,
  RefreshCcw,
  Calendar as CalendarIcon,
  Plus,
  CornerDownRight,
  Clock,
  Pencil,
  Check,
  X,
  Mic,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Search,
  CornerLeftUp,
  CircleAlert,
} from "lucide-react";
import {
  DndContext,
  DragEndEvent,
  DragOverEvent,
  DragStartEvent,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  SortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ApiError, apiGet, apiSend } from "@/lib/api";
import { syncAlarms, useAndroidAlarms } from "@/lib/androidApp";
import { confetti } from "@/lib/confetti";
import { dueDay, dueFromDay, parseDue } from "@/lib/dates";
import EventDetails from "./EventDetails";
import TaskAlarm from "./TaskAlarm";
import type { CalendarEvent } from "@/types/calendar";

interface Task {
  id: string;
  title: string;
  due?: string;
  status: "needsAction" | "completed";
  parent?: string;
  completed?: string;
  /** Lista de Google Tasks a la que pertenece (ausente en tareas locales). */
  listId?: string;
  listTitle?: string;
  /** Presente en tareas asignadas desde Docs o Chat (Google no permite anidarlas). */
  assignmentInfo?: unknown;
}

interface TasksResponse {
  tasks?: Task[];
  listId?: string;
  lists?: { id: string; title?: string }[];
}

/** Resultado de soltar una tarea sobre otra: dónde quedaría anidada o por qué no. */
type NestPlan =
  | { ok: true; targetId: string; parent: Task }
  | { ok: false; targetId: string; reason: string };

// Arrastrar sirve para anidar: las demás filas no se desplazan, así la fila de
// destino se queda quieta bajo el cursor.
const keepInPlace: SortingStrategy = () => null;

/** Mensaje de error de la API (ya apto para el usuario) o el texto por defecto. */
function apiErrorMessage(error: unknown, fallback: string) {
  return (error instanceof ApiError && error.userMessage) || fallback;
}

/** Normaliza para buscar sin distinguir mayúsculas ni tildes ("practica" ≈ "práctica"). */
const DIACRITICS = /[\u0300-\u036f]/g;

function normalizeText(value: string) {
  return value.normalize("NFD").replace(DIACRITICS, "").toLowerCase().trim();
}

function SortableTaskItem({
  task,
  isCompleted,
  isSubtask,
  onComplete,
  getTrafficLightColor,
  isEditing,
  editTitle,
  editDue,
  onEditStart,
  onEditCancel,
  onEditSave,
  onEditTitleChange,
  onEditDueChange,
  isSaving,
  showListName,
  isDragDisabled,
  dropTarget,
  onOutdent,
}: {
  task: Task;
  isCompleted: boolean;
  isSubtask: boolean;
  showListName: boolean;
  isDragDisabled: boolean;
  /** Estado de la fila como destino del arrastre en curso. */
  dropTarget: { ok: true } | { ok: false; reason: string } | null;
  onOutdent: (task: Task) => void;
  onComplete: (id: string) => void;
  getTrafficLightColor: (date?: string) => string;
  isEditing: boolean;
  editTitle: string;
  editDue: string;
  onEditStart: (task: Task) => void;
  onEditCancel: () => void;
  onEditSave: () => void;
  onEditTitleChange: (v: string) => void;
  onEditDueChange: (v: string) => void;
  isSaving: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, disabled: isDragDisabled });

  // Con la lista filtrada, arrastrar reordenaría contra vecinos ocultos.
  const isDragLocked = isEditing || isDragDisabled;

  const elementRef = useRef<HTMLDivElement>(null);

  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      setNodeRef(node);
      elementRef.current = node;
    },
    [setNodeRef],
  );

  useLayoutEffect(() => {
    if (elementRef.current) {
      const base = CSS.Transform.toString(transform) ?? "";
      // Mientras se arrastra, la tarjeta se corre a la derecha (como una
      // subtarea) para dejar visible la fila de destino, y sin transición
      // para que siga al cursor sin retraso.
      elementRef.current.style.transform = isDragging
        ? `${base} translateX(32px)`
        : base;
      elementRef.current.style.transition = isDragging
        ? "none"
        : transition || "";
    }
  }, [transform, transition, isDragging]);

  const surface = isDragging
    ? "z-20 cursor-grabbing bg-neutral-800/80 opacity-90 shadow-2xl ring-2 ring-blue-500/60"
    : dropTarget?.ok
      ? "bg-emerald-500/15 ring-2 ring-emerald-500/70"
      : dropTarget
        ? "bg-red-500/10 ring-2 ring-red-500/60"
        : `bg-neutral-800/40 ${isCompleted ? "" : "hover:bg-neutral-800/80 hover:border-neutral-700"}`;

  return (
    <div
      ref={setRefs}
      {...(isDragLocked ? {} : attributes)}
      {...(isDragLocked ? {} : listeners)}
      className={`group relative flex items-start gap-3 p-4 rounded-xl transition-all border border-transparent ${surface} ${isCompleted ? "opacity-60" : ""} ${isSubtask ? "ml-8 border-l-2 border-neutral-700" : ""} ${isDragLocked ? "" : "touch-manipulation cursor-grab"}`}
    >
      {dropTarget && (
        <span
          className={`absolute -top-2.5 right-4 z-30 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide shadow pointer-events-none ${dropTarget.ok ? "bg-emerald-600 text-white" : "bg-red-600 text-white"}`}
          title={dropTarget.ok ? undefined : dropTarget.reason}
        >
          {dropTarget.ok ? "Soltar para anidar aquí" : "No se puede anidar"}
        </span>
      )}
      {isSubtask && (
        <CornerDownRight className="w-4 h-4 text-gray-500 -ml-2 mr-1" />
      )}

      {/* Complete button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          if (!isEditing) onComplete(task.id);
        }}
        onPointerDown={(e) => e.stopPropagation()}
        className={`flex-shrink-0 transition-colors ${isCompleted ? "text-green-500 cursor-default" : "text-gray-400 hover:text-blue-500"}`}
        aria-label="Complete task"
        disabled={isCompleted || isEditing}
      >
        {isCompleted ? (
          <CheckCircle2 className="w-6 h-6" />
        ) : (
          <Circle className="w-6 h-6" />
        )}
      </button>

      {isEditing ? (
        /* ── Inline edit mode ── */
        <div className="flex-1 flex flex-col gap-2 min-w-0">
          <input
            type="text"
            value={editTitle}
            onChange={(e) => onEditTitleChange(e.target.value)}
            onPointerDown={(e) => e.stopPropagation()}
            className="w-full bg-neutral-700/60 text-white rounded-lg py-1.5 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
            aria-label="Edit task title"
            autoFocus
          />
          <input
            type="date"
            value={editDue}
            onChange={(e) => onEditDueChange(e.target.value)}
            onPointerDown={(e) => e.stopPropagation()}
            className="bg-neutral-700/60 text-white rounded-lg py-1.5 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all calendar-picker-indicator-white"
            aria-label="Edit task due date"
          />
        </div>
      ) : (
        /* ── Display mode ── */
        <div className="flex-1 min-w-0">
          <div className="pointer-events-none">
            <p
              className={`text-gray-200 font-medium break-words ${isCompleted ? "line-through text-gray-500" : ""}`}
            >
              {task.title}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              {task.due && (
                <span className="text-xs text-gray-500">
                  Due: {format(parseDue(task.due), "MMM d")}
                </span>
              )}
              {showListName && task.listTitle && (
                <span className="text-[10px] uppercase tracking-wide text-gray-400 bg-neutral-700/50 rounded-full px-2 py-0.5">
                  {task.listTitle}
                </span>
              )}
            </div>
          </div>
          {!isCompleted && <TaskAlarm taskId={task.id} due={task.due} />}
        </div>
      )}

      {/* Action buttons */}
      {!isCompleted && (
        <div className="flex items-center gap-1 flex-shrink-0">
          {isEditing ? (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); onEditSave(); }}
                onPointerDown={(e) => e.stopPropagation()}
                disabled={isSaving || !editTitle.trim()}
                className="p-1.5 text-green-400 hover:text-green-300 hover:bg-white/10 rounded-lg transition-colors disabled:opacity-50"
                aria-label="Save task"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onEditCancel(); }}
                onPointerDown={(e) => e.stopPropagation()}
                disabled={isSaving}
                className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-white/10 rounded-lg transition-colors"
                aria-label="Cancel edit"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              {isSubtask && (
                <button
                  onClick={(e) => { e.stopPropagation(); onOutdent(task); }}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="p-1.5 text-gray-500 hover:text-emerald-400 hover:bg-white/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100 pointer-coarse:opacity-100 focus:opacity-100"
                  aria-label="Sacar de la tarea principal"
                  title="Sacar de la tarea principal"
                >
                  <CornerLeftUp className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); onEditStart(task); }}
                onPointerDown={(e) => e.stopPropagation()}
                className="p-1.5 text-gray-500 hover:text-blue-400 hover:bg-white/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100 pointer-coarse:opacity-100 focus:opacity-100"
                aria-label="Edit task"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      )}

      {/* Traffic light (only in display mode) */}
      {task.due && !isCompleted && !isEditing && (
        <div
          className={`w-3 h-3 rounded-full flex-shrink-0 ${getTrafficLightColor(task.due)} shadow-[0_0_10px_rgba(0,0,0,0.3)]`}
          title="Priority Status"
        />
      )}
    </div>
  );
}

export default function TaskList() {
  const { data: session, status: sessionStatus } = useSession();
  // useSession entrega un objeto nuevo cada vez que refresca la sesión (p. ej.
  // al volver a la pestaña); depender de él recargaba todo en cada foco.
  const isAuthenticated = sessionStatus === "authenticated";
  const isAndroidApp = useAndroidAlarms() !== null;
  const [tasks, setTasks] = useState<Task[]>([]);
  // De dónde salió `tasks`: evita borrar las alarmas del teléfono con la lista
  // vacía de antes de cargar.
  const [tasksSource, setTasksSource] = useState<"google" | "local" | null>(
    null,
  );
  const [completedTasks, setCompletedTasks] = useState<Task[]>([]);
  const [showCompleted, setShowCompleted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [listId, setListId] = useState<string | null>(null);
  const [taskLists, setTaskLists] = useState<{ id: string; title?: string }[]>(
    [],
  );
  const [newTask, setNewTask] = useState("");
  const [newTaskDue, setNewTaskDue] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  // Track locally completed tasks to keep them visible and struck through
  const [locallyCompleted, setLocallyCompleted] = useState<Set<string>>(
    new Set(),
  );

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [completedEvents, setCompletedEvents] = useState<Set<string>>(
    new Set(),
  );

  // Arrastre en curso: tarea que se mueve y fila bajo el cursor.
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [overDragId, setOverDragId] = useState<string | null>(null);

  const query = normalizeText(search);
  const isSearching = query.length > 0;

  // Inline task editing state
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDue, setEditDue] = useState("");
  const [isSavingTask, setIsSavingTask] = useState(false);

  // Inline calendar event editing state
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editEventSummary, setEditEventSummary] = useState("");
  const [isSavingEvent, setIsSavingEvent] = useState(false);

  // Calendar Event Creation State
  const [newEventSummary, setNewEventSummary] = useState("");
  const [newEventDate, setNewEventDate] = useState("");
  const [newEventTime, setNewEventTime] = useState("");
  const [isAddingEvent, setIsAddingEvent] = useState(false);

  // En pantallas táctiles se arrastra manteniendo pulsado: con el mismo gesto
  // que en el escritorio no se podía desplazar la página sobre las tareas.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
  );

  const startVoiceTyping = (setter: React.Dispatch<React.SetStateAction<string>>) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn("La API de Web Speech no está soportada en este navegador.");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'es-CO';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setter((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onerror = (event: any) => {
      if (event.error === 'not-allowed') {
        alert("El acceso al micrófono fue denegado. Por favor, permite el uso del micrófono en la configuración de tu navegador (el ícono del candado en la barra de direcciones) y recarga la página.");
      } else {
        console.warn("Aviso en reconocimiento de voz:", event.error);
      }
    };

    recognition.start();
  };

  // La lista a la que pertenece la tarea; cae a la lista por defecto para
  // tareas creadas antes de que el API devolviera listId.
  const listIdForTask = useCallback(
    (taskId: string) =>
      tasks.find((t) => t.id === taskId)?.listId ??
      completedTasks.find((t) => t.id === taskId)?.listId ??
      listId,
    [tasks, completedTasks, listId],
  );

  const fetchTasks = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      // Se consultan con allSettled para soportar consentimiento granular de
      // Google OAuth (p. ej. si el usuario concede acceso a Tasks pero no a
      // Calendar, o viceversa, la integración autorizada sigue funcionando).
      const [res, compRes, calendarRes] = await Promise.allSettled([
        apiGet<TasksResponse>("/api/tasks"),
        apiGet<TasksResponse>("/api/tasks?completed=true"),
        apiGet<{ events?: CalendarEvent[] }>("/api/calendar"),
      ]);

      if (res.status === "fulfilled") {
        setTasks(res.value.tasks || []);
        setTasksSource("google");
        setListId(res.value.listId ?? null);
        setTaskLists(res.value.lists || []);
      } else {
        console.error("Failed to fetch tasks", res.reason);
      }

      if (compRes.status === "fulfilled") {
        setCompletedTasks(compRes.value.tasks || []);
      }

      if (calendarRes.status === "fulfilled") {
        setEvents(calendarRes.value.events || []);
        syncAlarms({ events: calendarRes.value.events || [] });
      } else {
        console.error("Failed to fetch calendar events", calendarRes.reason);
      }

      if (res.status === "rejected" && calendarRes.status === "rejected") {
        setNotice(
          apiErrorMessage(res.reason, "No se pudieron cargar tus tareas."),
        );
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  /* eslint-disable react-hooks/set-state-in-effect --
   * Sincronización con sistemas externos: la API de Google al cambiar la
   * sesión y localStorage al montar. localStorage no existe durante el SSR,
   * así que leerlo en un inicializador de estado causaría un desajuste de
   * hidratación; un efecto es la forma segura.
   */
  // Load tasks on mount or session change
  useEffect(() => {
    if (isAuthenticated) {
      fetchTasks();
    } else if (sessionStatus === "unauthenticated") {
      // Load local tasks
      const savedTasks = localStorage.getItem("localTasks");
      if (savedTasks) {
        try {
          const parsed: unknown = JSON.parse(savedTasks);
          setTasks(Array.isArray(parsed) ? (parsed as Task[]) : []);
        } catch (e) {
          console.error("Failed to parse local tasks", e);
          setTasks([]);
        }
      } else {
        setTasks([]);
      }
      setTasksSource("local");
    }
  }, [isAuthenticated, sessionStatus, fetchTasks]);

  // Load completed events from local storage to persist daily checkmarks
  useEffect(() => {
    const savedEvents = localStorage.getItem("completedCalendarEvents");
    if (savedEvents) {
      try {
        const parsed: unknown = JSON.parse(savedEvents);
        if (Array.isArray(parsed)) {
          setCompletedEvents(
            new Set(
              parsed.filter((item): item is string => typeof item === "string"),
            ),
          );
        }
      } catch (e) {
        console.error("Failed to parse completed events", e);
      }
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Mantiene al día las alarmas de la app Android (sin efecto en la web).
  useEffect(() => {
    const pending = tasks.filter(
      (t) => t.status !== "completed" && !locallyCompleted.has(t.id),
    );
    if (isAuthenticated && tasksSource === "google") {
      syncAlarms({ tasks: pending, localTasks: [] });
    } else if (
      sessionStatus === "unauthenticated" &&
      tasksSource === "local"
    ) {
      syncAlarms({ localTasks: pending });
    }
  }, [tasks, locallyCompleted, tasksSource, isAuthenticated, sessionStatus]);

  // Los avisos se ocultan solos.
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), 7000);
    return () => clearTimeout(timeout);
  }, [notice]);

  const saveLocalTasks = (newTasks: Task[]) => {
    setTasks(newTasks);
    localStorage.setItem("localTasks", JSON.stringify(newTasks));
  };

  // Google Tasks admite un solo nivel de subtareas: soltar sobre una subtarea
  // equivale a soltar sobre su tarea principal.
  const planNesting = (activeId: string, overId: string): NestPlan | null => {
    const active = tasks.find((t) => t.id === activeId);
    const over = tasks.find((t) => t.id === overId);
    if (!active || !over || active.id === over.id) return null;

    const parent = tasks.find((t) => t.id === (over.parent ?? over.id));
    if (!parent || parent.id === active.id || active.parent === parent.id) {
      return null;
    }

    if (tasks.some((t) => t.parent === active.id)) {
      return {
        ok: false,
        targetId: parent.id,
        reason: `«${active.title}» ya tiene subtareas y Google Tasks solo permite un nivel. Saca primero sus subtareas.`,
      };
    }

    if (active.assignmentInfo || parent.assignmentInfo) {
      return {
        ok: false,
        targetId: parent.id,
        reason: "Las tareas asignadas desde Google Docs o Chat no se pueden anidar.",
      };
    }

    return { ok: true, targetId: parent.id, parent };
  };

  /** Anida la tarea bajo `parent` o, con null, la deja en el nivel principal. */
  const moveTask = async (taskId: string, parent: Task | null) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    const updatedTasks = tasks.map((t) =>
      t.id === taskId
        ? {
            ...t,
            parent: parent?.id,
            listId: parent?.listId ?? t.listId,
            listTitle: parent?.listTitle ?? t.listTitle,
          }
        : t,
    );

    if (!session) {
      saveLocalTasks(updatedTasks);
      return;
    }

    setTasks(updatedTasks); // Optimistic update

    // Si la tarea principal está en otra lista, Google mueve la subtarea a esa
    // lista (antes se descartaba el arrastre sin avisar).
    const sourceList = task.listId ?? listId;
    const targetList = parent?.listId ?? sourceList;
    const changesList = !!targetList && targetList !== sourceList;

    try {
      await apiSend("PATCH", "/api/tasks", {
        tasklist: sourceList,
        task: taskId,
        parent: parent?.id ?? null,
        ...(changesList && { destinationTasklist: targetList }),
      });
      if (changesList) await fetchTasks();
    } catch (error) {
      console.error("Failed to move task", error);
      setNotice(apiErrorMessage(error, "No se pudo mover la tarea."));
      fetchTasks();
    }
  };

  const resetDrag = () => {
    setActiveDragId(null);
    setOverDragId(null);
  };

  const handleDragStart = ({ active }: DragStartEvent) => {
    setActiveDragId(String(active.id));
    setOverDragId(null);
  };

  const handleDragOver = ({ over }: DragOverEvent) => {
    setOverDragId(over ? String(over.id) : null);
  };

  const handleDragEnd = async ({ active, over }: DragEndEvent) => {
    resetDrag();

    // La lista filtrada oculta vecinos: reordenar ahí daría un padre erróneo.
    if (!over || isSearching) return;

    const plan = planNesting(String(active.id), String(over.id));
    if (!plan) return;

    if (!plan.ok) {
      setNotice(plan.reason);
      return;
    }

    await moveTask(String(active.id), plan.parent);
  };

  const dragPlan =
    activeDragId && overDragId ? planNesting(activeDragId, overDragId) : null;

  const saveCompletedEvents = (newSet: Set<string>) => {
    setCompletedEvents(newSet);
    syncAlarms({ doneEvents: Array.from(newSet) });
    localStorage.setItem(
      "completedCalendarEvents",
      JSON.stringify(Array.from(newSet)),
    );
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.trim()) return;

    setIsAdding(true);
    const dueISO = newTaskDue ? dueFromDay(newTaskDue) : undefined;

    confetti({
      particleCount: 50,
      spread: 50,
      origin: { y: 0.6 },
      colors: ["#60A5FA", "#818CF8"],
    });

    if (!session) {
      const newLocalTask: Task = {
        id: crypto.randomUUID(),
        title: newTask,
        status: "needsAction",
        due: dueISO,
      };
      saveLocalTasks([newLocalTask, ...tasks]);
      setNewTask("");
      setNewTaskDue("");
      setIsAdding(false);
      return;
    }

    try {
      await apiSend("POST", "/api/tasks", {
        tasklist: listId,
        title: newTask,
        status: "needsAction",
        due: dueISO,
      });
      setNewTask("");
      setNewTaskDue("");
      await fetchTasks();
    } catch (error) {
      console.error("Failed to add task", error);
      setNotice(apiErrorMessage(error, "No se pudo crear la tarea."));
    } finally {
      setIsAdding(false);
    }
  };

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newEventSummary.trim() ||
      !newEventDate ||
      !newEventTime ||
      !session
    )
      return;

    setIsAddingEvent(true);
    try {
      const startDateTime = new Date(`${newEventDate}T${newEventTime}`);
      const endDateTime = new Date(startDateTime.getTime() + 60 * 60 * 1000);

      await apiSend("POST", "/api/calendar", {
        summary: newEventSummary,
        start: startDateTime.toISOString(),
        end: endDateTime.toISOString(),
      });

      setNewEventSummary("");
      setNewEventDate("");
      setNewEventTime("");

      confetti({
        particleCount: 50,
        spread: 50,
        origin: { y: 0.6 },
        colors: ["#A78BFA", "#F472B6"],
      });

      await fetchTasks();
    } catch (error) {
      console.error("Failed to add event", error);
      setNotice(apiErrorMessage(error, "No se pudo crear el evento."));
    } finally {
      setIsAddingEvent(false);
    }
  };

  const completeTask = async (taskId: string) => {
    setLocallyCompleted((prev) => new Set(prev).add(taskId));

    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
    });

    if (!session) {
      const updatedTasks = tasks.map((t) =>
        t.id === taskId ? { ...t, status: "completed" as const } : t,
      );
      saveLocalTasks(updatedTasks);
      return;
    }

    try {
      await apiSend("PATCH", "/api/tasks", {
        tasklist: listIdForTask(taskId),
        task: taskId,
        status: "completed",
      });
    } catch (error) {
      console.error("Failed to complete task", error);
      setNotice(apiErrorMessage(error, "No se pudo completar la tarea."));
      setLocallyCompleted((prev) => {
        const next = new Set(prev);
        next.delete(taskId);
        return next;
      });
      fetchTasks();
    }
  };

  const uncompleteTask = async (taskId: string) => {
    if (!session) {
       const updatedTasks = tasks.map(t => t.id === taskId ? { ...t, status: 'needsAction' as const } : t);
       saveLocalTasks(updatedTasks);
       return;
    }

    setLocallyCompleted((prev) => {
      const next = new Set(prev);
      next.delete(taskId);
      return next;
    });

    try {
      await apiSend("PATCH", "/api/tasks", {
        tasklist: listIdForTask(taskId),
        task: taskId,
        status: "needsAction",
      });
      fetchTasks();
    } catch (error) {
      console.error("Failed to uncomplete task", error);
      setNotice(apiErrorMessage(error, "No se pudo reactivar la tarea."));
    }
  };

  // ── Inline task edit handlers ──
  const handleTaskEditStart = (task: Task) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditDue(task.due ? dueDay(task.due) : "");
  };

  const handleTaskEditCancel = () => {
    setEditingTaskId(null);
    setEditTitle("");
    setEditDue("");
  };

  const handleTaskEditSave = async () => {
    if (!editingTaskId || !editTitle.trim()) return;
    setIsSavingTask(true);

    const dueISO = editDue ? dueFromDay(editDue) : undefined;

    if (!session) {
      // Local update
      const updated = tasks.map((t) =>
        t.id === editingTaskId
          ? { ...t, title: editTitle.trim(), due: dueISO }
          : t,
      );
      saveLocalTasks(updated);
      handleTaskEditCancel();
      setIsSavingTask(false);
      return;
    }

    try {
      await apiSend("PATCH", "/api/tasks", {
        tasklist: listIdForTask(editingTaskId),
        task: editingTaskId,
        title: editTitle.trim(),
        due: dueISO,
      });
      // Optimistic UI update
      setTasks((prev) =>
        prev.map((t) =>
          t.id === editingTaskId
            ? { ...t, title: editTitle.trim(), due: dueISO }
            : t,
        ),
      );
      handleTaskEditCancel();
    } catch (error) {
      console.error("Failed to update task", error);
      setNotice(apiErrorMessage(error, "No se pudo guardar la tarea."));
    } finally {
      setIsSavingTask(false);
    }
  };

  // ── Inline calendar event edit handlers ──
  const handleEventEditStart = (event: CalendarEvent) => {
    setEditingEventId(event.id);
    setEditEventSummary(event.summary);
  };

  const handleEventEditCancel = () => {
    setEditingEventId(null);
    setEditEventSummary("");
  };

  const handleEventEditSave = async () => {
    if (!editingEventId || !editEventSummary.trim()) return;
    setIsSavingEvent(true);

    try {
      await apiSend("PATCH", "/api/calendar", {
        eventId: editingEventId,
        summary: editEventSummary.trim(),
      });
      // Optimistic UI update
      setEvents((prev) =>
        prev.map((e) =>
          e.id === editingEventId
            ? { ...e, summary: editEventSummary.trim() }
            : e,
        ),
      );
      handleEventEditCancel();
    } catch (error) {
      console.error("Failed to update event", error);
      setNotice(apiErrorMessage(error, "No se pudo guardar el evento."));
    } finally {
      setIsSavingEvent(false);
    }
  };

  const completeEvent = async (event: CalendarEvent) => {
    if (completedEvents.has(event.id)) return;

    const newCompleted = new Set(completedEvents);
    newCompleted.add(event.id);
    saveCompletedEvents(newCompleted);

    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
    });

    try {
      await apiSend("POST", "/api/tasks", {
        tasklist: listId,
        title: `[Calendar] ${event.summary}`,
        status: "completed",
      });
    } catch (error) {
      console.error("Failed to sync completed event to tasks", error);
    }
  };

  const getEventTime = (event: CalendarEvent) => {
    if (event.start.dateTime) {
      return format(parseISO(event.start.dateTime), "h:mm a");
    }
    return "All Day";
  };

  const filterEvents = (
    eventList: CalendarEvent[],
    day: "today" | "tomorrow",
  ) => {
    return eventList.filter((e) => {
      const start = e.start.dateTime || e.start.date;
      if (!start) return false;
      const date = parseISO(start);
      if (day === "today") return isToday(date);
      if (day === "tomorrow") return isTomorrow(date);
      return false;
    });
  };

  const todayEvents = filterEvents(events, "today");
  const tomorrowEvents = filterEvents(events, "tomorrow");

  // Group tasks to ensure subtasks appear under their parents
  const groupedTasks = (() => {
    const roots = tasks.filter((t) => !t.parent);
    const childrenMap = new Map<string, Task[]>();

    tasks
      .filter((t) => t.parent)
      .forEach((t) => {
        if (t.parent) {
          const current = childrenMap.get(t.parent) || [];
          current.push(t);
          childrenMap.set(t.parent, current);
        }
      });

    const result: Task[] = [];
    roots.forEach((root) => {
      result.push(root);
      if (childrenMap.has(root.id)) {
        result.push(...childrenMap.get(root.id)!);
      }
    });

    // Subtareas cuyo padre no está en la lista (p. ej. el padre ya se completó)
    // quedaban fuera del render: se añaden al final en vez de desaparecer.
    const rendered = new Set(result.map((t) => t.id));
    tasks.forEach((t) => {
      if (!rendered.has(t.id)) result.push(t);
    });

    return result;
  })();

  // ── Búsqueda de tareas ──
  const matchesQuery = (task: Task) =>
    normalizeText(task.title).includes(query) ||
    (!!task.listTitle && normalizeText(task.listTitle).includes(query));

  // Si coincide una subtarea, se conserva su tarea principal para no perder el
  // contexto de la jerarquía.
  const visibleTasks = (() => {
    if (!isSearching) return groupedTasks;

    const matched = new Set(
      groupedTasks.filter(matchesQuery).map((t) => t.id),
    );
    groupedTasks.forEach((t) => {
      if (t.parent && matched.has(t.id)) matched.add(t.parent);
    });

    return groupedTasks.filter((t) => matched.has(t.id));
  })();

  const visibleCompletedTasks = isSearching
    ? completedTasks.filter(matchesQuery)
    : completedTasks;

  const getTrafficLightColor = (dueDate?: string) => {
    if (!dueDate) return "bg-gray-500";
    const date = parseDue(dueDate);
    if (isPast(date) || isToday(date)) return "bg-red-500";
    if (isTomorrow(date)) return "bg-orange-500";
    return "bg-green-500";
  };

  // Reusable calendar event row (for Today/Tomorrow sections)
  const renderEventRow = (event: CalendarEvent) => {
    const isCompleted = completedEvents.has(event.id);
    const isEditing = editingEventId === event.id;

    return (
      <div
        key={event.id}
        className={`group flex items-start gap-3 p-4 bg-neutral-800/40 rounded-xl transition-all border border-transparent ${isCompleted ? "opacity-50" : "hover:bg-neutral-800/80 hover:border-neutral-700"}`}
      >
        {/* Complete event button */}
        <button
          onClick={() => { if (!isEditing) completeEvent(event); }}
          className={`flex-shrink-0 transition-colors ${isCompleted ? "text-green-500 cursor-default" : "text-gray-400 hover:text-blue-500"}`}
          aria-label="Complete event"
          disabled={isCompleted || isEditing}
        >
          {isCompleted ? (
            <CheckCircle2 className="w-6 h-6" />
          ) : (
            <Circle className="w-6 h-6" />
          )}
        </button>

        {isEditing ? (
          <div className="flex-1 flex gap-2 min-w-0">
            <input
              type="text"
              value={editEventSummary}
              onChange={(e) => setEditEventSummary(e.target.value)}
              className="flex-1 min-w-0 bg-neutral-700/60 text-white rounded-lg py-1.5 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all"
              aria-label="Edit event title"
              autoFocus
            />
          </div>
        ) : (
          <div className="flex-1 min-w-0">
            <p
              className={`text-gray-200 font-medium break-words ${isCompleted ? "line-through text-gray-500" : ""}`}
            >
              {event.summary}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">
              {getEventTime(event)}
              {event.htmlLink && /^https?:\/\//i.test(event.htmlLink) && (
                <>
                  {" · "}
                  <a
                    href={event.htmlLink}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="hover:text-gray-300 underline decoration-gray-600 underline-offset-2"
                  >
                    Abrir en Calendar
                  </a>
                </>
              )}
            </p>
            <EventDetails event={event} />
          </div>
        )}

        {/* Edit / Save / Cancel buttons */}
        {!isCompleted && (
          <div className="flex items-center gap-1 flex-shrink-0">
            {isEditing ? (
              <>
                <button
                  onClick={handleEventEditSave}
                  disabled={isSavingEvent || !editEventSummary.trim()}
                  className="p-1.5 text-green-400 hover:text-green-300 hover:bg-white/10 rounded-lg transition-colors disabled:opacity-50"
                  aria-label="Save event"
                >
                  {isSavingEvent ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )}
                </button>
                <button
                  onClick={handleEventEditCancel}
                  disabled={isSavingEvent}
                  className="p-1.5 text-gray-400 hover:text-red-400 hover:bg-white/10 rounded-lg transition-colors"
                  aria-label="Cancel event edit"
                >
                  <X className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                onClick={() => handleEventEditStart(event)}
                className="p-1.5 text-gray-500 hover:text-purple-400 hover:bg-white/10 rounded-lg transition-colors opacity-0 group-hover:opacity-100 pointer-coarse:opacity-100"
                aria-label="Edit event"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-neutral-900/50 backdrop-blur-md rounded-2xl p-4 sm:p-6 border border-neutral-800 shadow-xl h-full flex flex-col">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-white flex items-center gap-2">
          <span
            className={`w-2 h-8 rounded-full ${session ? "bg-blue-500" : "bg-orange-500"}`}
          ></span>
          {session ? "Tasks" : "My Tasks (Local)"}
        </h2>
        {session && (
          <button
            onClick={fetchTasks}
            className="p-2 hover:bg-white/10 rounded-full transition-colors"
            disabled={loading}
            aria-label="Refresh tasks"
          >
            {loading ? (
              <Loader2 className="w-5 h-5 text-gray-400 animate-spin" />
            ) : (
              <RefreshCcw className="w-5 h-5 text-gray-400" />
            )}
          </button>
        )}
      </div>

      <div className="flex-1 space-y-6 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-neutral-700">
        {/* Add Task Input */}
        <form onSubmit={handleAddTask} className="relative flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-56">
            <input
              type="text"
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              placeholder="Add a new task..."
              aria-label="Nueva tarea"
              className="w-full bg-neutral-800/60 text-white placeholder-gray-500 rounded-xl py-3 pl-4 pr-20 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
              disabled={isAdding}
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
              {/* El WebView de Android no trae dictado; el teclado sí. */}
              {!isAndroidApp && (
                <button
                  type="button"
                  onClick={() => startVoiceTyping(setNewTask)}
                  aria-label="Dictar tarea por voz"
                  className="p-1.5 text-gray-400 hover:text-blue-400 transition-colors"
                  title="Dictar por voz"
                >
                  <Mic className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                disabled={!newTask.trim() || isAdding}
                aria-label="Agregar tarea"
                className="p-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-500 disabled:opacity-50 disabled:hover:bg-blue-600 transition-colors"
              >
                {isAdding ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
          <input
            type="date"
            value={newTaskDue}
            onChange={(e) => setNewTaskDue(e.target.value)}
            className="bg-neutral-800/60 text-white rounded-xl px-3 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all w-auto calendar-picker-indicator-white"
            title="Set Due Date"
          />
        </form>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-gray-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setSearch("");
            }}
            placeholder="Buscar tarea..."
            aria-label="Buscar tarea"
            className="w-full bg-neutral-800/60 text-white placeholder-gray-500 rounded-xl py-2.5 pl-11 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all [&::-webkit-search-cancel-button]:hidden"
          />
          {isSearching && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-500 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
              aria-label="Limpiar búsqueda"
              title="Limpiar búsqueda"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {isSearching && (
          <p className="-mt-3 text-xs text-gray-500">
            {visibleTasks.length + visibleCompletedTasks.length === 0
              ? "Sin coincidencias"
              : `${visibleTasks.length} pendiente${visibleTasks.length === 1 ? "" : "s"} · ${visibleCompletedTasks.length} terminada${visibleCompletedTasks.length === 1 ? "" : "s"}`}
          </p>
        )}

        {notice && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200"
          >
            <CircleAlert className="w-4 h-4 mt-0.5 flex-shrink-0 text-red-400" />
            <p className="flex-1">{notice}</p>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="p-0.5 text-red-300 hover:text-white rounded transition-colors"
              aria-label="Cerrar aviso"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Tasks Section */}
        <div className="space-y-3">
          {tasks.length === 0 && !loading && sessionStatus !== "loading" && (
            <p className="text-gray-400 text-center py-4">
              {session
                ? "No tasks pending. Chill!"
                : "No local tasks. Add one to get started!"}
            </p>
          )}

          {tasks.length > 0 && isSearching && visibleTasks.length === 0 && (
            <p className="text-gray-400 text-center py-4">
              Ninguna tarea pendiente coincide con «{search.trim()}».
            </p>
          )}

          <DndContext
            sensors={sensors}
            collisionDetection={pointerWithin}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={resetDrag}
          >
            <SortableContext
              items={visibleTasks.map((t) => t.id)}
              strategy={keepInPlace}
            >
              {visibleTasks.map((task) => {
                const isCompleted =
                  locallyCompleted.has(task.id) || task.status === "completed";
                const isSubtask = !!task.parent;

                return (
                  <SortableTaskItem
                    key={task.id}
                    task={task}
                    isCompleted={isCompleted}
                    isSubtask={isSubtask}
                    onComplete={completeTask}
                    getTrafficLightColor={getTrafficLightColor}
                    isEditing={editingTaskId === task.id}
                    editTitle={editTitle}
                    editDue={editDue}
                    onEditStart={handleTaskEditStart}
                    onEditCancel={handleTaskEditCancel}
                    onEditSave={handleTaskEditSave}
                    onEditTitleChange={setEditTitle}
                    onEditDueChange={setEditDue}
                    isSaving={isSavingTask}
                    showListName={taskLists.length > 1}
                    isDragDisabled={isSearching}
                    dropTarget={
                      dragPlan?.targetId === task.id
                        ? dragPlan.ok
                          ? { ok: true }
                          : { ok: false, reason: dragPlan.reason }
                        : null
                    }
                    onOutdent={(t) => moveTask(t.id, null)}
                  />
                );
              })}
            </SortableContext>
          </DndContext>
        </div>

        {/* Completed Tasks Accordion */}
        {session && visibleCompletedTasks.length > 0 && (
          <div className="border border-neutral-800 rounded-xl overflow-hidden mt-4">
            <button
              onClick={() => setShowCompleted(!showCompleted)}
              className="w-full flex items-center justify-between p-4 bg-neutral-800/40 hover:bg-neutral-800/80 transition-colors text-white font-medium"
            >
              <span>
                Tareas terminadas ({visibleCompletedTasks.length}
                {isSearching ? " coincidencia(s)" : ""})
              </span>
              {showCompleted ? (
                <ChevronUp className="w-5 h-5 text-gray-400" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-400" />
              )}
            </button>
            
            {showCompleted && (
              <div className="p-4 bg-neutral-900/50 space-y-3 max-h-[300px] overflow-y-auto scrollbar-thin scrollbar-thumb-neutral-700">
                {visibleCompletedTasks.map((task) => (
                  <div key={task.id} className="flex items-start justify-between gap-3 p-3 bg-neutral-800/30 rounded-xl border border-transparent hover:border-neutral-700 transition-all">
                    <div className="flex-1 min-w-0">
                      <p className="text-gray-400 line-through text-sm break-words">{task.title}</p>
                      <div className="flex flex-wrap items-center gap-2 mt-0.5">
                        {task.completed && (
                          <span className="text-xs text-gray-500">
                            Completada: {format(parseISO(task.completed), "dd MMM yyyy, h:mm a")}
                          </span>
                        )}
                        {taskLists.length > 1 && task.listTitle && (
                          <span className="text-[10px] uppercase tracking-wide text-gray-500 bg-neutral-800/60 rounded-full px-2 py-0.5">
                            {task.listTitle}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => uncompleteTask(task.id)}
                      className="p-1.5 text-gray-500 hover:text-blue-400 hover:bg-neutral-700/50 rounded-lg transition-colors flex-shrink-0"
                      title="Volver a habilitar"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {session && (
          <>
            <div className="border-t border-neutral-800 my-4"></div>

            {/* Calendar Events - Today */}
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-3">
                <CalendarIcon className="w-5 h-5 text-blue-400" />
                Today&apos;s Events
              </h3>
              <div className="space-y-3">
                {todayEvents.length === 0 ? (
                  <p className="text-gray-500 text-sm italic py-2 pl-2">
                    Sin reuniones para hoy
                  </p>
                ) : (
                  todayEvents.map(renderEventRow)
                )}
              </div>
            </div>

            {/* Calendar Events - Tomorrow */}
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-3">
                <CalendarIcon className="w-5 h-5 text-purple-400" />
                Tomorrow&apos;s Events
              </h3>
              <div className="space-y-3">
                {tomorrowEvents.length === 0 ? (
                  <p className="text-gray-500 text-sm italic py-2 pl-2">
                    Sin reuniones para mañana
                  </p>
                ) : (
                  tomorrowEvents.map(renderEventRow)
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {session && (
        <>
          <div className="border-t border-neutral-800 my-4"></div>

          {/* Create Calendar Event */}
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-3">
              <Clock className="w-5 h-5 text-green-400" />
              Create Activity
            </h3>
            <form
              onSubmit={handleAddEvent}
              className="space-y-3 bg-neutral-800/20 p-4 rounded-xl border border-neutral-800/50"
            >
              <div className="relative w-full">
                <input
                  type="text"
                  value={newEventSummary}
                  onChange={(e) => setNewEventSummary(e.target.value)}
                  placeholder="Event Title..."
                  className="w-full bg-neutral-800/60 text-white placeholder-gray-500 rounded-lg py-2 pl-3 pr-10 focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all text-sm"
                  disabled={isAddingEvent}
                />
                {!isAndroidApp && (
                  <button
                    type="button"
                    onClick={() => startVoiceTyping(setNewEventSummary)}
                    aria-label="Dictar evento por voz"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-500 hover:text-purple-400 transition-colors"
                    title="Dictar por voz"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="date"
                  value={newEventDate}
                  onChange={(e) => setNewEventDate(e.target.value)}
                  className="flex-1 bg-neutral-800/60 text-white rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all text-sm calendar-picker-indicator-white"
                  required
                  disabled={isAddingEvent}
                  aria-label="Event Date"
                />
                <input
                  type="time"
                  value={newEventTime}
                  onChange={(e) => setNewEventTime(e.target.value)}
                  className="flex-1 bg-neutral-800/60 text-white rounded-lg py-2 px-3 focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all text-sm clock-picker-indicator-white"
                  required
                  disabled={isAddingEvent}
                  aria-label="Event Time"
                />
              </div>
              <button
                type="submit"
                disabled={
                  !newEventSummary.trim() ||
                  !newEventDate ||
                  !newEventTime ||
                  isAddingEvent
                }
                className="w-full py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg font-medium hover:opacity-90 disabled:opacity-50 transition-all text-sm flex items-center justify-center gap-2"
              >
                {isAddingEvent ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  "Add to Calendar"
                )}
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
