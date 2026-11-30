import { cookies } from "next/headers";
import { query, queryOne } from "./db";
import { randomToken, sha256, verifySecret } from "./crypto";
import { HttpError } from "./http";

export type Role = "recipient" | "admin";

export type Session = { userId: string; role: Role; displayName: string };

const COOKIE: Record<Role, string> = {
  recipient: "j24_session",
  admin: "j24_admin",
};

/** Julie reste connectée tout l'hiver ; l'administrateur 7 jours. */
const SESSION_DAYS: Record<Role, number> = { recipient: 180, admin: 7 };

/** Limites de tentatives (persistées en base). */
const LIMITS: Record<Role, { perIp: number; ipWindowMin: number; global: number; globalWindowMin: number; daily: number }> = {
  recipient: { perIp: 5, ipWindowMin: 15, global: 25, globalWindowMin: 60, daily: 60 },
  admin: { perIp: 5, ipWindowMin: 15, global: 15, globalWindowMin: 60, daily: 30 },
};

function cookieOptions(role: Role, maxAgeSeconds: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: role === "admin" ? ("strict" as const) : ("lax" as const),
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function checkRateLimit(role: Role, ip: string): Promise<void> {
  const l = LIMITS[role];
  const rows = await query<{ ip_fail: number; global_fail: number; daily_fail: number }>(
    `select
       count(*) filter (where ip = $2 and created_at > now() - make_interval(mins => $3))::int as ip_fail,
       count(*) filter (where created_at > now() - make_interval(mins => $4))::int as global_fail,
       count(*)::int as daily_fail
     from login_attempts
     where scope = $1 and success = false and created_at > now() - interval '24 hours'`,
    [role, ip, l.ipWindowMin, l.globalWindowMin],
  );
  const r = rows[0];
  if (r.ip_fail >= l.perIp) {
    throw new HttpError(429, `Trop de tentatives. Réessaie dans ${l.ipWindowMin} minutes.`, { retryInMinutes: l.ipWindowMin });
  }
  if (r.global_fail >= l.global || r.daily_fail >= l.daily) {
    throw new HttpError(429, "Trop de tentatives. Le calendrier est temporairement verrouillé, réessaie un peu plus tard.", {
      retryInMinutes: l.globalWindowMin,
    });
  }
}

async function recordAttempt(role: Role, ip: string, success: boolean) {
  await query("insert into login_attempts (scope, ip, success) values ($1, $2, $3)", [role, ip, success]);
  // Ménage occasionnel.
  if (Math.random() < 0.05) {
    await query("delete from login_attempts where created_at < now() - interval '7 days'");
    await query("delete from sessions where expires_at < now()");
  }
}

/** Vérifie l'identifiant et ouvre une session. Retourne false si le secret est incorrect. */
export async function login(role: Role, secret: string, ip: string): Promise<boolean> {
  await checkRateLimit(role, ip);
  const user = await queryOne<{ id: string; credential_hash: string }>(
    "select id, credential_hash from users where role = $1",
    [role],
  );
  if (!user) {
    throw new HttpError(503, role === "admin" ? "Le compte administrateur n'est pas encore configuré (ADMIN_PASSWORD)." : "Le code n'est pas encore configuré.");
  }
  const ok = await verifySecret(secret, user.credential_hash);
  await recordAttempt(role, ip, ok);
  if (!ok) return false;

  const token = randomToken();
  const days = SESSION_DAYS[role];
  await query("insert into sessions (id, user_id, role, expires_at) values ($1, $2, $3, now() + make_interval(days => $4))", [
    sha256(token),
    user.id,
    role,
    days,
  ]);
  const jar = await cookies();
  jar.set(COOKIE[role], token, cookieOptions(role, days * 86400));
  return true;
}

export async function logout(role: Role): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE[role])?.value;
  if (token) await query("delete from sessions where id = $1", [sha256(token)]);
  jar.set(COOKIE[role], "", cookieOptions(role, 0));
}

export async function getSession(role: Role): Promise<Session | null> {
  const jar = await cookies();
  return sessionFromToken(role, jar.get(COOKIE[role])?.value);
}

/** Variante sans next/headers (routes Node « pages/api »). */
export async function sessionFromCookies(cookieMap: Partial<Record<string, string>>): Promise<Session | null> {
  return (await sessionFromToken("admin", cookieMap[COOKIE.admin])) ?? (await sessionFromToken("recipient", cookieMap[COOKIE.recipient]));
}

async function sessionFromToken(role: Role, token: string | undefined): Promise<Session | null> {
  if (!token || token.length > 200) return null;
  const row = await queryOne<{ user_id: string; role: Role; display_name: string }>(
    `select s.user_id, s.role, u.display_name
       from sessions s join users u on u.id = s.user_id
      where s.id = $1 and s.role = $2 and s.expires_at > now()`,
    [sha256(token), role],
  );
  if (!row) return null;
  return { userId: row.user_id, role: row.role, displayName: row.display_name };
}

export async function requireSession(role: Role): Promise<Session> {
  const s = await getSession(role);
  if (!s) throw new HttpError(401, "Authentification requise.");
  return s;
}

/** Session Julie ou administrateur (pour la lecture des médias). */
export async function getAnySession(): Promise<Session | null> {
  return (await getSession("admin")) ?? (await getSession("recipient"));
}

/** Supprime toutes les sessions d'un rôle (après changement de code / mot de passe). */
export async function revokeSessions(role: Role): Promise<void> {
  await query("delete from sessions where role = $1", [role]);
}
