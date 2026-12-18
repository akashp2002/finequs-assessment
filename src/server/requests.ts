import { sql } from "drizzle-orm";
import type { Database } from "./database";

// Bound the bytes actually read even when Content-Length is missing.
export async function readJson(request: Request, limit = 32768) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let body = "",
    size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(value, { stream: true });
    }
    return JSON.parse(body + decoder.decode());
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

// Shared across server instances for the single-caller demo.
export async function reserveSuggestion(db: Database, now = Date.now()) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(45707154)`);
    await tx.execute(
      sql`delete from finequs.ai_requests where attempted <= ${now - 60000}`,
    );
    const result = await tx.execute(
      sql`select count(*) as total from finequs.ai_requests`,
    );
    if (Number(result.rows[0].total) >= 10) return false;
    await tx.execute(sql`insert into finequs.ai_requests values (${now})`);
    return true;
  });
}
