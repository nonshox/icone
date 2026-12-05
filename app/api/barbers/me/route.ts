import "server-only";
import { requireUser } from "@/lib/api/guard";
import { getBarber } from "@/lib/domain/professional";
import { apiOk } from "@/lib/http";

export async function GET() {
  const guarded = await requireUser();
  if (!guarded.ok) return guarded.response;
  const barber = await getBarber(guarded.actor.userId);
  return apiOk({ barber });
}
