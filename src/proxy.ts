import { auth } from "@/auth";
import { NextResponse } from "next/server";

export default auth((req) => {
  if (!req.auth?.user?.email) {
    const signIn = new URL("/api/auth/signin", req.url);
    signIn.searchParams.set("callbackUrl", req.nextUrl.pathname || "/");
    return NextResponse.redirect(signIn);
  }

  const email = req.auth.user.email.toLowerCase();
  const allowed =
    process.env.ALLOWED_EMAILS?.split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean) ?? [];

  if (allowed.length > 0 && !allowed.includes(email)) {
    return NextResponse.redirect(new URL("/unauthorized", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|unauthorized).*)",
  ],
};
