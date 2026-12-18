import { cookies } from "next/headers";
import { cookieName, expiry } from "./auth";
import { database } from "./database";

export async function currentSession() {
  const token = (await cookies()).get(cookieName)?.value;
  return token ? expiry(await database(), token) : 0;
}
export function validOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin === "null") return false;
  try {
    const url = new URL(origin);
    return (
      url.host === request.headers.get("host") &&
      (url.protocol === "https:" || localHttp(url))
    );
  } catch {
    return false;
  }
}
export function localHttp(url: URL) {
  return (
    url.protocol === "http:" &&
    ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
  );
}
