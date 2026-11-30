import { requireSession, revokeSessions } from "@/lib/auth";
import { hashSecret, verifySecret } from "@/lib/crypto";
import { query, queryOne } from "@/lib/db";
import { assertSameOrigin, handler, HttpError, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Modification du code de Julie et/ou du mot de passe administrateur. */
export const PUT = handler(async (req) => {
  assertSameOrigin(req);
  await requireSession("admin");
  const { currentPassword, newPin, newAdminPassword } = await readJson<{
    currentPassword?: string;
    newPin?: string;
    newAdminPassword?: string;
  }>(req);

  const admin = await queryOne<{ credential_hash: string }>("select credential_hash from users where role = 'admin'");
  if (!admin || typeof currentPassword !== "string" || !(await verifySecret(currentPassword, admin.credential_hash))) {
    throw new HttpError(403, "Mot de passe administrateur actuel incorrect.");
  }

  if (newPin !== undefined && newPin !== "") {
    if (!/^\d{4}$/.test(newPin)) throw new HttpError(400, "Le code de Julie doit contenir exactement 4 chiffres.");
    const hash = await hashSecret(newPin);
    const updated = await query("update users set credential_hash = $1 where role = 'recipient' returning id", [hash]);
    if (!updated.length) {
      const s = await queryOne<{ recipient_name: string }>("select recipient_name from settings where id = 1");
      await query("insert into users (display_name, role, credential_hash) values ($1, 'recipient', $2)", [s?.recipient_name ?? "Julie", hash]);
    }
    await revokeSessions("recipient");
  }

  if (newAdminPassword !== undefined && newAdminPassword !== "") {
    if (newAdminPassword.length < 12) throw new HttpError(400, "Le mot de passe administrateur doit contenir au moins 12 caractères.");
    await query("update users set credential_hash = $1 where role = 'admin'", [await hashSecret(newAdminPassword)]);
    await revokeSessions("admin");
    return json({ ok: true, relogin: true });
  }
  return json({ ok: true });
});
