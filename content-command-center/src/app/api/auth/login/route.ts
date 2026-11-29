import { NextResponse } from "next/server";
import { cookieOptions, passwordsMatch, SESSION_COOKIE, sessionToken } from "@/lib/auth";

export async function POST(request: Request) {
  const expected = process.env.APP_PASSWORD;
  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  const url = new URL(request.url);
  if (!expected || !passwordsMatch(password, expected)) {
    return NextResponse.redirect(new URL("/login?error=1", url));
  }
  const response = NextResponse.redirect(new URL("/", url));
  response.cookies.set(SESSION_COOKIE, sessionToken(expected), cookieOptions());
  return response;
}
