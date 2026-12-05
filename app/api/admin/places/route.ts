import "server-only";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api/guard";
export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  return NextResponse.json({ ok: true as const, places: [] });
}
export async function POST() { return NextResponse.json({ ok: false as const, error: { message: "Places are not used in v2.", code: "not_supported" } }, { status: 410 }); }
export async function PATCH() { return NextResponse.json({ ok: false as const, error: { message: "Places are not used in v2.", code: "not_supported" } }, { status: 410 }); }
