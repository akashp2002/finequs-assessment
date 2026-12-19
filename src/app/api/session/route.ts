import { readJson } from "@/server/requests";
import { cookies } from "next/headers";
import { cookieName, lifetime, revoke, signIn } from "@/server/auth";
import { currentSession, localHttp, validOrigin } from "@/server/session";
import { database } from "@/server/database";
import { isIP } from "node:net";

const reply = (
  status: number,
  data: object = {},
  headers: Record<string, string> = {},
) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
export async function GET() {
  try {
    const expires = await currentSession();
    return reply(expires ? 200 : 401, { expires });
  } catch {
    return reply(503);
  }
}
export async function POST(request: Request) {
  if (!validOrigin(request)) return reply(403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply(415);
  const data = await readJson(request, 1024);
  if (typeof data?.pin !== "string" || !/^\d{6}$/.test(data.pin))
    return reply(400);
  try {
    // Vercel supplies this header at ingress. Local hosts share a fallback limit.
    const address =
      process.env.VERCEL === "1"
        ? request.headers.get("x-vercel-forwarded-for")?.trim()
        : undefined;
    const source = address && isIP(address) ? address : "local";
    const store = await cookies();
    const result = await signIn(
      await database(),
      data.pin,
      Date.now(),
      store.get(cookieName)?.value,
      source,
    );
    if (result.status === 429)
      return reply(
        429,
        { retryAfter: result.retryAfter },
        { "Retry-After": String(result.retryAfter) },
      );
    if (result.status !== 200) return reply(401);
    store.set(cookieName, result.token, {
      httpOnly: true,
      sameSite: "strict",
      secure: !localHttp(new URL(request.headers.get("origin")!)),
      path: "/",
      maxAge: lifetime,
    });
    return reply(200, { expires: result.expires });
  } catch {
    return reply(503);
  }
}
export async function DELETE(request: Request) {
  if (!validOrigin(request)) return reply(403);
  try {
    const store = await cookies();
    const token = store.get(cookieName)?.value;
    if (token) await revoke(await database(), token);
    store.delete(cookieName);
    return reply(200);
  } catch {
    return reply(503);
  }
}
