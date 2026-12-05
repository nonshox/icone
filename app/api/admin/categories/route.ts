import "server-only";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api/guard";
export async function GET() {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;
  return NextResponse.json({ ok: true as const, categories: [] });
}
export async function POST() { return NextResponse.json({ ok: false as const, error: { message: "Categories are not used in v2.", code: "not_supported" } }, { status: 410 }); }
export async function PATCH() { return NextResponse.json({ ok: false as const, error: { message: "Categories are not used in v2.", code: "not_supported" } }, { status: 410 }); }
