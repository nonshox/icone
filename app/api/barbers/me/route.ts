import "server-only";
import { requireUser } from "@/lib/api/guard";
import { apiOk } from "@/lib/http";

export async function GET() {
  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;
  return apiOk({ barber: guarded.actor.barber });
}
