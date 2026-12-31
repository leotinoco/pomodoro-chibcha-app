import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { redeemLoginCode, sessionCookies } from "@/lib/mobileAuth";

const schema = z.object({
  code: z.string().min(1).max(16_384),
  verifier: z.string().min(43).max(128),
});

/** Canjea el código de la app Android por la cookie de sesión. */
export async function POST(req: NextRequest) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  const session = parsed.success
    ? await redeemLoginCode(parsed.data.code, parsed.data.verifier)
    : null;

  if (!session) {
    return NextResponse.json(
      { error: "El inicio de sesión venció. Intenta de nuevo." },
      { status: 400 },
    );
  }

  const response = NextResponse.json({ ok: true });
  response.headers.set("Cache-Control", "private, no-store");
  for (const cookie of sessionCookies(session)) response.cookies.set(cookie);
  return response;
}
