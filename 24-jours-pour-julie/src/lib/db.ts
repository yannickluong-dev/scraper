import { Pool, types, type PoolClient, type QueryResultRow } from "pg";

// Les colonnes "date" restent des chaînes YYYY-MM-DD (pas de conversion de fuseau).
types.setTypeParser(1082, (v: string) => v);
// bigint -> number (tailles de fichiers, compteurs)
types.setTypeParser(20, (v: string) => Number(v));
import { DEFAULT_DAYS, DEFAULT_PIECE_POSITIONS, DEFAULT_SETTINGS } from "./content";
import { hashSecret } from "./crypto";
import { addDays, zonedToUtc } from "./time";

const SCHEMA_VERSION = 1;

const SCHEMA_SQL = `
create table if not exists app_meta (
  key text primary key,
  value text not null
);

create table if not exists settings (
  id int primary key default 1 check (id = 1),
  application_title text not null,
  recipient_name text not null,
  subtitle text not null,
  login_title text not null,
  welcome_message text not null,
  pin_error_message text not null,
  introduction_letter text not null,
  start_date date not null,
  timezone text not null default 'Europe/Paris',
  snow_enabled boolean not null default true,
  animations_enabled boolean not null default true,
  music_enabled boolean not null default false,
  music_media_id uuid,
  final_message text not null,
  signature text not null default 'Yannick',
  puzzle_image_media_id uuid,
  chapters jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  role text not null unique check (role in ('recipient', 'admin')),
  credential_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  id text primary key,
  user_id uuid not null references users(id) on delete cascade,
  role text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists sessions_expires_idx on sessions (expires_at);

create table if not exists login_attempts (
  id bigserial primary key,
  scope text not null,
  ip text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists login_attempts_scope_idx on login_attempts (scope, created_at);

create table if not exists calendar_days (
  id serial primary key,
  day_number int not null unique check (day_number between 1 and 24),
  chapter int not null check (chapter between 1 and 4),
  title text not null default '',
  message text not null default '',
  surprise_description text not null default '',
  surprise_type text not null default 'message',
  external_url text,
  unlock_at timestamptz not null,
  publication_status text not null default 'published' check (publication_status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists media (
  id uuid primary key default gen_random_uuid(),
  calendar_day_id int references calendar_days(id) on delete cascade,
  kind text not null check (kind in ('photo', 'video', 'audio', 'puzzle_piece', 'puzzle_full', 'music')),
  status text not null default 'uploading' check (status in ('uploading', 'ready')),
  storage_driver text not null,
  storage_key text not null,
  mime_type text not null,
  file_size bigint not null,
  chunk_size int not null,
  chunk_count int not null,
  original_name text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists media_day_idx on media (calendar_day_id);

create table if not exists media_chunks (
  media_id uuid not null references media(id) on delete cascade,
  idx int not null,
  data bytea not null,
  primary key (media_id, idx)
);

create table if not exists user_progress (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  calendar_day_id int not null references calendar_days(id) on delete cascade,
  opened_at timestamptz not null default now(),
  redeemed_at timestamptz,
  unique (user_id, calendar_day_id)
);

create table if not exists puzzle_pieces (
  id serial primary key,
  position int not null unique check (position between 0 and 23),
  calendar_day_id int unique references calendar_days(id) on delete set null,
  media_id uuid references media(id) on delete set null
);
`;

declare global {
  // eslint-disable-next-line no-var
  var __julie_pool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __julie_ready: Promise<void> | undefined;
}

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL n'est pas configurée.");
  }
  const isLocal = /localhost|127\.0\.0\.1/.test(connectionString);
  return new Pool({
    connectionString,
    max: 3,
    idleTimeoutMillis: 10_000,
    ssl: isLocal || /sslmode=disable/.test(connectionString) ? undefined : { rejectUnauthorized: false },
  });
}

export function pool(): Pool {
  if (!globalThis.__julie_pool) globalThis.__julie_pool = createPool();
  return globalThis.__julie_pool;
}

export async function ensureDb(): Promise<void> {
  if (!globalThis.__julie_ready) {
    globalThis.__julie_ready = migrate().catch((err) => {
      globalThis.__julie_ready = undefined;
      throw err;
    });
  }
  return globalThis.__julie_ready;
}

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T[]> {
  await ensureDb();
  const res = await pool().query<T>(text, params);
  return res.rows;
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export async function transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  await ensureDb();
  const client = await pool().connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Création du schéma et des données initiales — idempotent. */
async function migrate(): Promise<void> {
  const client = await pool().connect();
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock(24122026)");
    await client.query("create table if not exists app_meta (key text primary key, value text not null)");
    const v = await client.query<{ value: string }>("select value from app_meta where key = 'schema_version'");
    const current = Number(v.rows[0]?.value ?? 0);
    if (current < SCHEMA_VERSION) {
      await client.query(SCHEMA_SQL);
      await client.query(
        "insert into app_meta (key, value) values ('schema_version', $1) on conflict (key) do update set value = excluded.value",
        [String(SCHEMA_VERSION)],
      );
    }
    await seed(client);
    await client.query("commit");
  } catch (err) {
    await client.query("rollback").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function seed(client: PoolClient): Promise<void> {
  const s = DEFAULT_SETTINGS;
  await client.query(
    `insert into settings (id, application_title, recipient_name, subtitle, login_title, welcome_message, pin_error_message,
       introduction_letter, start_date, timezone, snow_enabled, animations_enabled, music_enabled, final_message, chapters)
     values (1, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     on conflict (id) do nothing`,
    [
      s.applicationTitle,
      s.recipientName,
      s.subtitle,
      s.loginTitle,
      s.welcomeMessage,
      s.pinErrorMessage,
      s.introductionLetter,
      s.startDate,
      s.timezone,
      s.snowEnabled,
      s.animationsEnabled,
      s.musicEnabled,
      s.finalMessage,
      JSON.stringify(s.chapters),
    ],
  );

  const count = await client.query<{ n: string }>("select count(*)::text as n from calendar_days");
  if (Number(count.rows[0].n) === 0) {
    for (const d of DEFAULT_DAYS) {
      const unlockAt = zonedToUtc(addDays(s.startDate, d.day - 1), "00:00", s.timezone);
      const inserted = await client.query<{ id: number }>(
        `insert into calendar_days (day_number, chapter, title, message, surprise_description, surprise_type, unlock_at, publication_status)
         values ($1, $2, $3, $4, $5, $6, $7, 'published') returning id`,
        [d.day, d.chapter, d.title, d.message, d.description, d.type, unlockAt],
      );
      await client.query(
        "insert into puzzle_pieces (position, calendar_day_id) values ($1, $2) on conflict (position) do nothing",
        [DEFAULT_PIECE_POSITIONS[d.day - 1], inserted.rows[0].id],
      );
    }
  }

  // Comptes : initialisés une seule fois depuis les variables d'environnement, puis hachés en base.
  const users = await client.query<{ role: string }>("select role from users");
  const roles = new Set(users.rows.map((u) => u.role));
  const pin = process.env.JULIE_PIN;
  if (!roles.has("recipient") && pin && /^\d{4}$/.test(pin)) {
    await client.query("insert into users (display_name, role, credential_hash) values ($1, 'recipient', $2)", [
      s.recipientName,
      await hashSecret(pin),
    ]);
  }
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!roles.has("admin") && adminPassword && adminPassword.length >= 8) {
    await client.query("insert into users (display_name, role, credential_hash) values ('Administrateur', 'admin', $1)", [
      await hashSecret(adminPassword),
    ]);
  }
}
