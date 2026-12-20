import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export function proxy(request: NextRequest) {
  // Pemeriksaan optimistik: hanya keberadaan cookie, BUKAN keabsahan sesi.
  // Pengamanan sebenarnya ada di DAL, Server Action, dan Route Handler.
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/masuk", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/kas/:path*", "/transaksi/:path*", "/tujuan/:path*", "/verifikasi/:path*"],
};
