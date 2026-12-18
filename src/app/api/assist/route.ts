import { currentSession, validOrigin } from "@/server/session";
import { requestSchema, suggest } from "@/server/assist";
import { istMinute } from "@/lib/clock";

export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    if (!(await currentSession())) return new Response(null, { status: 401 });
    if (!validOrigin(request)) return new Response(null, { status: 403 });
    if (!request.headers.get("content-type")?.startsWith("application/json"))
      return new Response(null, { status: 415 });
    const input = requestSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!input.success) return new Response(null, { status: 400 });
    const result = await suggest(
      input.data,
      istMinute(new Date()),
      process.env.GEMINI_API_KEY?.trim(),
    );
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json(
      { error: "Suggestions unavailable. Retry or save manually." },
      { status: 503 },
    );
  }
}
