import { database } from "@/server/database";
import { CallError, listLeads, recordCall } from "@/server/calls";
import { istMinute } from "@/lib/clock";

export const runtime = "nodejs";

function failure(error: unknown) {
  if (error instanceof CallError)
    return Response.json({ error: error.message }, { status: error.status });
  console.error(
    "Database operation failed",
    error instanceof Error ? error.name : "unknown",
  );
  return Response.json(
    { error: "Database unavailable. Please retry." },
    { status: 503 },
  );
}
export async function GET() {
  try {
    return Response.json(
      { leads: await listLeads(await database()) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== request.headers.get("host"))
      throw new CallError("Invalid origin.", 403);
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      throw new CallError("Expected JSON.", 415);
    const body = await request.json().catch(() => null);
    const db = await database();
    await recordCall(db, body, istMinute(new Date()));
    return Response.json({ leads: await listLeads(db) });
  } catch (error) {
    return failure(error);
  }
}
