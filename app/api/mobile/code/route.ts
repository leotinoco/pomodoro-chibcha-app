import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import {
  ANDROID_PACKAGE,
  ANDROID_SCHEME,
  CHALLENGE_PATTERN,
  createLoginCode,
} from "@/lib/mobileAuth";

/** Entrega la sesión del navegador a la app Android (ver lib/mobileAuth). */
export async function GET(req: NextRequest) {
  // Sólo desde el botón de /mobile/login: otro sitio no puede disparar la
  // entrega de la sesión con un enlace o una redirección.
  if (req.headers.get("sec-fetch-site") !== "same-origin") {
    return NextResponse.json({ error: "Origen no permitido." }, { status: 403 });
  }

  const challenge = req.nextUrl.searchParams.get("challenge") ?? "";
  if (!CHALLENGE_PATTERN.test(challenge)) {
    return NextResponse.json({ error: "Solicitud inválida." }, { status: 400 });
  }

  const headers = new Headers({ "Cache-Control": "private, no-store" });
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.accessToken) {
    headers.set("Location", `/mobile/login?challenge=${challenge}`);
    return new NextResponse(null, { status: 302, headers });
  }

  const code = await createLoginCode(token, challenge);
  // El intent nombra el paquete: ninguna otra app instalada puede recibirlo.
  headers.set(
    "Location",
    `intent://login?code=${encodeURIComponent(code)}#Intent;scheme=${ANDROID_SCHEME};package=${ANDROID_PACKAGE};end`,
  );
  return new NextResponse(null, { status: 302, headers });
}
