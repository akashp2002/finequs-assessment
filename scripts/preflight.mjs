import pg from "pg";
const env = process.env;
function check(label, ok) {
  console.log(ok ? "PASS" : "BLOCKED", label);
  if (!ok) process.exitCode = 1;
}
check("Six-digit APP_PIN", /^\d{6}$/.test(env.APP_PIN ?? ""));
check("SESSION_SECRET length", (env.SESSION_SECRET?.trim().length ?? 0) >= 32);
check("Live Gemini key present", Boolean(env.GEMINI_API_KEY?.trim()));
check(
  "No public secret settings",
  !Object.keys(env).some((k) =>
    /^NEXT_PUBLIC_.*(GEMINI_API_KEY|APP_PIN|SESSION_SECRET|DATABASE_URL)/.test(
      k,
    ),
  ),
);
let url;
try {
  url = new URL(env.DATABASE_URL);
} catch {}
const valid =
  url &&
  ["postgresql:", "postgres:"].includes(url.protocol) &&
  url.hostname &&
  url.searchParams.get("sslmode") === "verify-full" &&
  url.searchParams.getAll("sslmode").length === 1;
check("Hosted DATABASE_URL with sslmode=verify-full", valid);
if (valid) {
  const client = new pg.Client({
    connectionString: env.DATABASE_URL,
    connectionTimeoutMillis: 8000,
    query_timeout: 8000,
  });
  try {
    await client.connect();
    const { rows } = await client.query(
      "select has_database_privilege(current_database(),'CREATE') as can_create",
    );
    check(
      "Database connection and schema creation privilege",
      rows[0].can_create,
    );
  } catch {
    check("Database connection and permissions", false);
  } finally {
    await client.end();
  }
}
