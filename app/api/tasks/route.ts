import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { getGoogleClient } from "@/lib/google";
import { googleErrorResponse } from "@/lib/googleErrors";
import { tasks as tasksApi, tasks_v1 } from "@googleapis/tasks";
import { z } from "zod";

// Google Tasks devuelve 20 elementos por página por defecto (máx. 100).
// Sin paginar, las cuentas con muchas tareas sólo mostraban las primeras 20.
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

const googleId = z.string().min(1).max(256);

const taskPatchSchema = z.object({
  tasklist: googleId,
  task: googleId,
  status: z.enum(["needsAction", "completed"]).optional(),
  parent: googleId.optional().nullable(),
  previous: googleId.optional().nullable(),
  /** Lista destino al anidar bajo una tarea de otra lista. */
  destinationTasklist: googleId.optional(),
  due: z.string().datetime().optional().nullable(),
  title: z.string().trim().min(1).max(1024).optional(),
});

const taskCreateSchema = z.object({
  tasklist: googleId.nullish(),
  title: z.string().trim().min(1).max(1024),
  status: z.enum(["needsAction", "completed"]).optional(),
  due: z.string().datetime().optional().nullable(),
});

// Restricciones de Google Tasks al mover (documentadas en tasks.move).
const MOVE_ERROR_MESSAGES = {
  400: "Google Tasks no permitió anidar esta tarea. Las tareas repetitivas y las asignadas desde Docs o Chat no pueden tener subtareas ni ser subtareas.",
};

type TaskWithList = tasks_v1.Schema$Task & {
  listId: string;
  listTitle?: string | null;
};

async function listAllTaskLists(service: tasks_v1.Tasks) {
  const items: tasks_v1.Schema$TaskList[] = [];
  let pageToken: string | undefined;
  let pages = 0;

  do {
    const response = await service.tasklists.list({
      maxResults: PAGE_SIZE,
      pageToken,
    });
    items.push(...(response.data.items || []));
    pageToken = response.data.nextPageToken ?? undefined;
    pages += 1;
  } while (pageToken && pages < MAX_PAGES);

  return items;
}

async function listAllTasks(
  service: tasks_v1.Tasks,
  tasklist: string,
  params: Pick<
    tasks_v1.Params$Resource$Tasks$List,
    "showCompleted" | "showHidden" | "updatedMin"
  >,
) {
  const items: tasks_v1.Schema$Task[] = [];
  let pageToken: string | undefined;
  let pages = 0;

  do {
    const response = await service.tasks.list({
      ...params,
      tasklist,
      maxResults: PAGE_SIZE,
      pageToken,
    });
    items.push(...(response.data.items || []));
    pageToken = response.data.nextPageToken ?? undefined;
    pages += 1;
  } while (pageToken && pages < MAX_PAGES);

  return items;
}

export async function GET(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const getCompleted = searchParams.get("completed") === "true";

  const auth = getGoogleClient({
    accessToken: token.accessToken as string,
    refreshToken: token.refreshToken as string | undefined,
    accessTokenExpires: token.accessTokenExpires as number | undefined,
  });
  const service = tasksApi({ version: "v1", auth });

  try {
    const taskLists = (await listAllTaskLists(service)).filter(
      (list): list is tasks_v1.Schema$TaskList & { id: string } => !!list.id,
    );

    const defaultListId = taskLists[0]?.id;

    if (!defaultListId) {
      return NextResponse.json({ tasks: [], lists: [] });
    }

    // Cada tarea viaja con el id de su lista para que las mutaciones
    // (completar, editar, mover) apunten siempre a la lista correcta.
    const withListId = (
      items: tasks_v1.Schema$Task[],
      list: tasks_v1.Schema$TaskList & { id: string },
    ): TaskWithList[] =>
      items.map((task) => ({
        ...task,
        listId: list.id,
        listTitle: list.title,
      }));

    const lists = taskLists.map((list) => ({
      id: list.id,
      title: list.title,
    }));

    if (getCompleted) {
      // Fetch completed tasks from the last 7 days
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const perList = await Promise.all(
        taskLists.map(async (list) =>
          withListId(
            await listAllTasks(service, list.id, {
              showCompleted: true,
              showHidden: true,
              updatedMin: sevenDaysAgo.toISOString(),
            }),
            list,
          ),
        ),
      );

      const completedTasks = perList
        .flat()
        .filter((task) => task.status === "completed")
        .sort((a, b) => {
          const dateA = a.completed ? new Date(a.completed).getTime() : 0;
          const dateB = b.completed ? new Date(b.completed).getTime() : 0;
          return dateB - dateA;
        });

      return NextResponse.json({
        tasks: completedTasks,
        listId: defaultListId,
        lists,
      });
    }

    const perList = await Promise.all(
      taskLists.map(async (list) =>
        withListId(
          await listAllTasks(service, list.id, {
            showCompleted: false,
            showHidden: false,
          }),
          list,
        ),
      ),
    );

    return NextResponse.json({
      tasks: perList.flat(),
      listId: defaultListId,
      lists,
    });
  } catch (error) {
    return googleErrorResponse("Error fetching tasks", error);
  }
}

export async function PATCH(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = taskPatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const {
    tasklist,
    task,
    status,
    parent,
    previous,
    destinationTasklist,
    due,
    title,
  } = parsed.data;

  const auth = getGoogleClient({
    accessToken: token.accessToken as string,
    refreshToken: token.refreshToken as string | undefined,
    accessTokenExpires: token.accessTokenExpires as number | undefined,
  });
  const service = tasksApi({ version: "v1", auth });

  try {
    if (
      parent !== undefined ||
      previous !== undefined ||
      destinationTasklist !== undefined
    ) {
      try {
        const moveResponse = await service.tasks.move({
          tasklist,
          task,
          // Sin parent la tarea queda en el nivel principal.
          parent: parent || undefined,
          previous: previous || undefined,
          destinationTasklist:
            destinationTasklist && destinationTasklist !== tasklist
              ? destinationTasklist
              : undefined,
        });
        return NextResponse.json(moveResponse.data);
      } catch (error) {
        return googleErrorResponse(
          "Error moving task",
          error,
          MOVE_ERROR_MESSAGES,
        );
      }
    }

    const response = await service.tasks.patch({
      tasklist,
      task,
      requestBody: {
        ...(title !== undefined && { title }),
        ...(status !== undefined && { status }),
        ...(due !== undefined && { due }),
      },
    });

    return NextResponse.json(response.data);
  } catch (error) {
    return googleErrorResponse("Error updating task", error);
  }
}

export async function POST(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = taskCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { tasklist, title, status, due } = parsed.data;

  const auth = getGoogleClient({
    accessToken: token.accessToken as string,
    refreshToken: token.refreshToken as string | undefined,
    accessTokenExpires: token.accessTokenExpires as number | undefined,
  });
  const service = tasksApi({ version: "v1", auth });

  try {
    let targetTaskListId = tasklist ?? undefined;
    if (!targetTaskListId) {
      const taskLists = await service.tasklists.list();
      targetTaskListId = taskLists.data.items?.[0]?.id ?? undefined;
    }

    const response = await service.tasks.insert({
      tasklist: targetTaskListId,
      requestBody: {
        title,
        status,
        due,
      },
    });

    return NextResponse.json(response.data);
  } catch (error) {
    return googleErrorResponse("Error creating task", error);
  }
}
