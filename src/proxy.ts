/**
 * src/proxy.ts  (Next.js 16+ equivalent of middleware.ts)
 * Auth checks disabled — dashboard uses static local data only.
 */
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(_request: NextRequest) {
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/login",
  ],
};
