import { readJson } from "@/server/requests";
import { currentSession, validOrigin } from "@/server/session";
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
    if (!(await currentSession())) throw new CallError("Sign in again.", 401);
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
    if (!(await currentSession())) throw new CallError("Sign in again.", 401);
    if (!validOrigin(request)) throw new CallError("Invalid origin.", 403);
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      throw new CallError("Expected JSON.", 415);
    const body = await readJson(request);
    const db = await database();
    await recordCall(db, body, istMinute(new Date()));
    return Response.json({ leads: await listLeads(db) });
  } catch (error) {
    return failure(error);
  }
}
