import { createHash, timingSafeEqual } from "node:crypto";
import { decode, encode, type JWT } from "next-auth/jwt";

/*
 * Google no permite iniciar sesión dentro de un WebView, así que la app
 * Android abre el navegador del teléfono y recibe la sesión de vuelta con un
 * código de corta duración:
 *
 *  1. La app genera un secreto (verifier) y abre /mobile/login con su hash.
 *  2. Con la sesión iniciada, /api/mobile/code cifra la sesión junto con ese
 *     hash y la entrega a la app mediante un intent dirigido a su paquete.
 *  3. La app canjea código + verifier en /api/mobile/session por la cookie.
 *
 * El código no sirve sin el verifier, que nunca sale del teléfono. Se cifra
 * con una sal propia: así tampoco se acepta como cookie de sesión.
 */
const CODE_SALT = "android-login";
const CODE_MAX_AGE_SECONDS = 120;
const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export const ANDROID_PACKAGE = "club.chibcha.pomodoro";
export const ANDROID_SCHEME = "pomodorochibcha";

/** SHA-256 en base64url sin relleno. */
export const CHALLENGE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

interface LoginCode extends JWT {
  loginChallenge?: string;
}

const secret = () => process.env.NEXTAUTH_SECRET!;

export function createLoginCode(session: JWT, challenge: string) {
  const token: LoginCode = { ...session, loginChallenge: challenge };
  return encode({
    token,
    secret: secret(),
    maxAge: CODE_MAX_AGE_SECONDS,
    salt: CODE_SALT,
  });
}

/** Devuelve la cookie de sesión ya cifrada, o null si el código no es válido. */
export async function redeemLoginCode(code: string, verifier: string) {
  let payload: LoginCode | null;
  try {
    payload = await decode({ token: code, secret: secret(), salt: CODE_SALT });
  } catch {
    return null; // Vencido, alterado o cifrado con otra clave
  }
  if (!payload?.loginChallenge) return null;

  const { loginChallenge, ...session } = payload;
  const expected = Buffer.from(loginChallenge);
  const actual = Buffer.from(
    createHash("sha256").update(verifier).digest("base64url"),
  );
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    return null;
  }

  return encode({
    token: session,
    secret: secret(),
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

// Mismos nombres y fragmentos que usa NextAuth v4 (next-auth/core/lib/cookie).
const COOKIE_CHUNK_SIZE = 4096 - 163;

export function sessionCookies(value: string) {
  const secure =
    process.env.NEXTAUTH_URL?.startsWith("https://") ?? !!process.env.VERCEL;
  const name = `${secure ? "__Secure-" : ""}next-auth.session-token`;
  const options = {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure,
    maxAge: SESSION_MAX_AGE_SECONDS,
  };

  const count = Math.ceil(value.length / COOKIE_CHUNK_SIZE);
  return Array.from({ length: count }, (_, i) => ({
    name: count === 1 ? name : `${name}.${i}`,
    value: value.slice(i * COOKIE_CHUNK_SIZE, (i + 1) * COOKIE_CHUNK_SIZE),
    ...options,
  }));
}
