import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDatabase } from "@/shared/db/client";

export const runtime = "nodejs";

export async function GET() {
  try {
    await getDatabase().execute(sql`select 1`);
    return NextResponse.json({ status: "ok", database: "reachable" });
  } catch {
    return NextResponse.json(
      { status: "degraded", database: "unreachable" },
      { status: 503 },
    );
  }
}
