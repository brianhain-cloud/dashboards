import { createHash, createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "ccc_session";

export function sessionToken(password: string): string {
  return createHmac("sha256", password).update("content-command-center-v1").digest("hex");
}

export function passwordsMatch(input: string, expected: string): boolean {
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function isAuthed(): Promise<boolean> {
  const password = process.env.APP_PASSWORD;
  if (!password) return false;
  const jar = await cookies();
  const value = jar.get(SESSION_COOKIE)?.value;
  if (!value) return false;
  const expected = sessionToken(password);
  if (value.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(value), Buffer.from(expected));
}

export function cookieOptions() {
  // Secure cookies are dropped on http://127.0.0.1. Vercel sets VERCEL=1 and serves HTTPS.
  const secure = process.env.VERCEL === "1" || process.env.COOKIE_SECURE === "1";
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  };
}
