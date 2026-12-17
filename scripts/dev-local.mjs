import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, readdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = fileURLToPath(new URL("..", import.meta.url));
const work = path.join(root, ".realrank-local");
const data = path.join(work, "postgres");
const host = "127.0.0.1";
const appPort = 3000;
const helperPort = 3001;
const databasePort = 55442;
const appUrl = `http://${host}:${appPort}`;
const databaseUrl = `postgresql://postgres@${host}:${databasePort}/realrank_local`;
const fixtureOwner = "00000000-0000-4000-8000-000000000001";
const require = createRequire(import.meta.url);

function run(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.error?.code === "ENOENT") {
    throw new Error(`Install PostgreSQL and make sure ${command} is on your PATH.`);
  }
  if (result.error || result.status !== 0) {
    throw new Error(result.error?.message || result.stderr.trim() || result.stdout.trim());
  }
}

async function applySql(db, name, source) {
  if ((await db.query("SELECT 1 FROM local_setup_history WHERE name = $1", [name])).rowCount)
    return;
  // The SQL files already have outer transaction markers. Apply each file and
  // record its completion in one local transaction so a failed setup can retry.
  const sql = source
    .replace(/^\\set ON_ERROR_STOP on\s*/m, "")
    .replace(/^\s*BEGIN;\s*/i, "")
    .replace(/\s*COMMIT;\s*$/i, "");
  await db.query("BEGIN");
  try {
    await db.query(sql);
    await db.query("INSERT INTO local_setup_history (name) VALUES ($1)", [name]);
    await db.query("COMMIT");
  } catch (error) {
    await db.query("ROLLBACK");
    throw new Error(`Could not apply ${name}: ${error.message}`);
  }
}

let databaseStarted = false;
let database;
let app;
const helper = createServer(async (request, response) => {
  if (
    request.method !== "GET" ||
    request.url !== "/owner" ||
    request.headers.host !== `${host}:${helperPort}` ||
    request.headers["sec-fetch-site"] === "cross-site"
  ) {
    response.writeHead(404).end();
    return;
  }
  if (!database || !app) {
    response.writeHead(503).end("Realrank is starting. Reload in a moment.");
    return;
  }

  try {
    const token = randomBytes(32).toString("base64url");
    const hash = createHash("sha256").update(token).digest("hex");
    await database.query(
      `INSERT INTO owner_sessions (token_hash, owner_account_id, expires_at)
       VALUES ($1, $2, now() + interval '1 day')`,
      [hash, fixtureOwner],
    );
    response
      .writeHead(303, {
        Location: `${appUrl}/manage?listing=aarambh-realty`,
        "Cache-Control": "no-store",
        "Set-Cookie": `rr_owner=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`,
      })
      .end();
  } catch {
    response.writeHead(500).end("Could not open the local sample account.");
  }
});

try {
  await new Promise((resolve, reject) => {
    helper.once("error", reject);
    helper.listen(helperPort, host, resolve);
  });

  await mkdir(work, { recursive: true, mode: 0o700 });
  if (!(await readdir(data).catch(() => [])).includes("PG_VERSION")) {
    run("initdb", ["-D", data, "-A", "trust", "-U", "postgres", "--no-locale", "--encoding=UTF8"]);
  }
  run("pg_ctl", [
    "-D",
    data,
    "-l",
    path.join(work, "postgres.log"),
    "-o",
    `-h ${host} -p ${databasePort} -k '${work.replaceAll("'", "'\\''")}'`,
    "-w",
    "start",
  ]);
  databaseStarted = true;

  const admin = new pg.Client({
    connectionString: databaseUrl.replace(/realrank_local$/, "postgres"),
  });
  await admin.connect();
  try {
    if (!(await admin.query("SELECT 1 FROM pg_database WHERE datname = 'realrank_local'")).rowCount)
      await admin.query("CREATE DATABASE realrank_local");
  } finally {
    await admin.end();
  }

  database = new pg.Client({ connectionString: databaseUrl });
  await database.connect();
  await database.query("CREATE TABLE IF NOT EXISTS local_setup_history (name text PRIMARY KEY)");
  const migrations = path.join(root, "db/migrations");
  for (const name of (await readdir(migrations)).filter((name) => name.endsWith(".sql")).sort()) {
    await applySql(database, name, await readFile(path.join(migrations, name), "utf8"));
  }
  await applySql(
    database,
    "development-seed",
    await readFile(path.join(root, "db/seeds/development.sql"), "utf8"),
  );

  const env = {
    ...process.env,
    APP_ENV: "development",
    APP_URL: appUrl,
    DATABASE_URL: databaseUrl,
    DATABASE_SSL: "false",
    REALRANK_INDEXING_ENABLED: "false",
    RAZORPAY_LIVE_ENABLED: "false",
    RAZORPAY_KEY_ID: "local-disabled",
    RAZORPAY_KEY_SECRET: "local-disabled",
    RAZORPAY_WEBHOOK_SECRET: randomBytes(32).toString("hex"),
    MSG91_WIDGET_ID: "",
    MSG91_AUTH_KEY: "",
    MSG91_WHATSAPP_WIDGET_ID: "",
    MSG91_WHATSAPP_AUTH_KEY: "",
    R2_ACCOUNT_ID: "",
    R2_PORTFOLIO_BUCKET: "",
    R2_ACCESS_KEY_ID: "",
    R2_SECRET_ACCESS_KEY: "",
    REALRANK_LOCAL_MEDIA_DIR: path.join(work, "media"),
    REALRANK_LOCAL_MEDIA_SECRET: randomBytes(32).toString("hex"),
    STAFF_SUPABASE_URL: "",
    STAFF_SUPABASE_PUBLISHABLE_KEY: "",
    POSTHOG_PROJECT_TOKEN: "",
    POSTHOG_QUERY_KEY: "",
    POSTHOG_ENABLE_TEST_CAPTURE: "false",
  };
  app = spawn(
    process.execPath,
    [require.resolve("next/dist/bin/next"), "dev", "--hostname", host, "--port", String(appPort)],
    {
      cwd: root,
      env,
      stdio: "inherit",
    },
  );
  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => app.kill(signal));
  }
  console.log(
    `\nRealrank local   ${appUrl}\nSample owner     http://${host}:${helperPort}/owner\n`,
  );
  process.exitCode = await new Promise((resolve, reject) => {
    app.once("error", reject);
    app.once("exit", (code) => resolve(code ?? 0));
  });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (helper.listening) helper.close();
  if (database) await database.end();
  if (databaseStarted) {
    run("pg_ctl", ["-D", data, "-m", "fast", "-w", "stop"]);
  }
}
