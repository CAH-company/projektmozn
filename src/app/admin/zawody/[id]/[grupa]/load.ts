import { notFound } from "next/navigation";
import { getEvent, getRaces } from "@/lib/server/queries";

/** Zawody i wyścig grupy z adresu albo 404. */
export async function loadRace({ id, grupa }: { id: string; grupa: string }) {
  const n = Number(id);
  const event = Number.isSafeInteger(n) && n > 0 && n < 2 ** 31 ? await getEvent(n) : null;
  const race = event && (await getRaces(event.id)).find((r) => String(r.group_no) === grupa);
  if (!event || !race) notFound();
  return { event, race };
}
