import { NextResponse } from "next/server";
import { clearTeamCookieHeader } from "@/modules/team/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const isForm = (request.headers.get("content-type") ?? "").includes("form");
  const response = isForm
    ? new NextResponse(null, { status: 303, headers: { location: "/team/login" } })
    : NextResponse.json({ ok: true });
  response.headers.append("set-cookie", clearTeamCookieHeader());
  response.headers.set("cache-control", "no-store");
  return response;
}
