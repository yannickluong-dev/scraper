import { query, queryOne, transaction } from "./db";
import { HttpError } from "./http";
import { getSettings, type Settings } from "./settings";
import { serverNow, utcToZonedParts } from "./time";
import { SURPRISE_TYPES, VOUCHER_TYPES } from "./content";

export type DayState = "locked" | "available" | "opened";

/** Ce que le navigateur de Julie reçoit pour chaque case : jamais de contenu avant la date. */
export type PublicDay = {
  day: number;
  chapter: number;
  state: DayState;
  unlockAt: string;
  isToday: boolean;
};

export type MediaInfo = { id: string; kind: string; mimeType: string; url: string };

export type DayContent = {
  day: number;
  chapter: number;
  title: string;
  message: string;
  surpriseDescription: string;
  surpriseType: string;
  externalUrl: string | null;
  media: MediaInfo[];
  openedAt: string | null;
  redeemedAt: string | null;
};

export type PuzzleState = {
  cols: number;
  rows: number;
  hasImage: boolean;
  pieces: { position: number; unlocked: boolean; mediaId: string | null; day: number | null }[];
  unlockedCount: number;
  complete: boolean;
  fullImageMediaId: string | null;
  finalMessage: string | null;
};

type DayRow = {
  id: number;
  day_number: number;
  chapter: number;
  title: string;
  message: string;
  surprise_description: string;
  surprise_type: string;
  external_url: string | null;
  unlock_at: Date;
  publication_status: "draft" | "published";
  updated_at: Date;
};

export function isAvailable(row: Pick<DayRow, "unlock_at" | "publication_status">, now = serverNow()): boolean {
  return row.publication_status === "published" && row.unlock_at.getTime() <= now.getTime();
}

export async function getUserProgress(userId: string) {
  return query<{ day_number: number; opened_at: Date; redeemed_at: Date | null }>(
    `select d.day_number, p.opened_at, p.redeemed_at
       from user_progress p join calendar_days d on d.id = p.calendar_day_id
      where p.user_id = $1`,
    [userId],
  );
}

export async function getCalendarForUser(userId: string) {
  const now = serverNow();
  const settings = await getSettings();
  const [days, progress] = await Promise.all([
    query<DayRow>("select * from calendar_days order by day_number"),
    getUserProgress(userId),
  ]);
  const opened = new Map(progress.map((p) => [p.day_number, p]));
  const today = utcToZonedParts(now, settings.timezone).date;

  const publicDays: PublicDay[] = days.map((d) => {
    const available = isAvailable(d, now);
    return {
      day: d.day_number,
      chapter: d.chapter,
      // Une case ouverte reste consultable ; une case non disponible reste verrouillée.
      state: opened.has(d.day_number) && available ? "opened" : available ? "available" : "locked",
      unlockAt: d.unlock_at.toISOString(),
      isToday: utcToZonedParts(d.unlock_at, settings.timezone).date === today,
    };
  });

  const next = days
    .filter((d) => d.unlock_at.getTime() > now.getTime())
    .sort((a, b) => a.unlock_at.getTime() - b.unlock_at.getTime())[0];

  return {
    settings: publicSettings(settings),
    days: publicDays,
    openedCount: publicDays.filter((d) => d.state === "opened").length,
    availableCount: publicDays.filter((d) => d.state !== "locked").length,
    nextUnlock: next ? { day: next.day_number, at: next.unlock_at.toISOString() } : null,
    serverNow: now.toISOString(),
  };
}

export function publicSettings(s: Settings) {
  return {
    applicationTitle: s.applicationTitle,
    recipientName: s.recipientName,
    subtitle: s.subtitle,
    welcomeMessage: s.welcomeMessage,
    introductionLetter: s.introductionLetter,
    signature: s.signature,
    timezone: s.timezone,
    snowEnabled: s.snowEnabled,
    animationsEnabled: s.animationsEnabled,
    musicEnabled: s.musicEnabled && !!s.musicMediaId,
    musicUrl: s.musicEnabled && s.musicMediaId ? `/api/media/${s.musicMediaId}` : null,
    chapters: s.chapters,
  };
}

async function getDayRow(dayNumber: number): Promise<DayRow> {
  const row = await queryOne<DayRow>("select * from calendar_days where day_number = $1", [dayNumber]);
  if (!row) throw new HttpError(404, "Ce jour n'existe pas.");
  return row;
}

export async function getDayMedia(dayId: number): Promise<MediaInfo[]> {
  const rows = await query<{ id: string; kind: string; mime_type: string }>(
    "select id, kind, mime_type from media where calendar_day_id = $1 and status = 'ready' and kind in ('photo', 'video', 'audio') order by sort_order, created_at",
    [dayId],
  );
  return rows.map((m) => ({ id: m.id, kind: m.kind, mimeType: m.mime_type, url: `/api/media/${m.id}` }));
}

function toContent(row: DayRow, media: MediaInfo[], progress?: { opened_at: Date; redeemed_at: Date | null } | null): DayContent {
  return {
    day: row.day_number,
    chapter: row.chapter,
    title: row.title,
    message: row.message,
    surpriseDescription: row.surprise_description,
    surpriseType: row.surprise_type,
    externalUrl: row.external_url,
    media,
    openedAt: progress?.opened_at?.toISOString() ?? null,
    redeemedAt: progress?.redeemed_at?.toISOString() ?? null,
  };
}

/** Contenu d'une case pour Julie — refusé tant que la date (serveur) n'est pas atteinte. */
export async function getDayContentForUser(userId: string, dayNumber: number): Promise<DayContent> {
  const row = await getDayRow(dayNumber);
  if (!isAvailable(row)) {
    throw new HttpError(403, "Patience… cette surprise n'est pas encore prête.", { unlockAt: row.unlock_at.toISOString() });
  }
  const progress = await queryOne<{ opened_at: Date; redeemed_at: Date | null }>(
    "select opened_at, redeemed_at from user_progress where user_id = $1 and calendar_day_id = $2",
    [userId, row.id],
  );
  return toContent(row, await getDayMedia(row.id), progress);
}

/** Contenu d'une case pour l'administrateur (aperçu) — n'affecte pas la progression. */
export async function getDayContentForAdmin(dayNumber: number): Promise<DayContent> {
  const row = await getDayRow(dayNumber);
  return toContent(row, await getDayMedia(row.id), null);
}

/** Enregistre l'ouverture (une seule fois) et retourne la pièce de puzzle associée. */
export async function openDay(userId: string, dayNumber: number) {
  const row = await getDayRow(dayNumber);
  if (!isAvailable(row)) {
    throw new HttpError(403, "Patience… cette surprise n'est pas encore prête.");
  }
  const inserted = await query<{ id: number }>(
    "insert into user_progress (user_id, calendar_day_id) values ($1, $2) on conflict (user_id, calendar_day_id) do nothing returning id",
    [userId, row.id],
  );
  const piece = await queryOne<{ position: number; media_id: string | null }>(
    "select position, media_id from puzzle_pieces where calendar_day_id = $1",
    [row.id],
  );
  const counts = await queryOne<{ n: number }>("select count(*)::int as n from user_progress where user_id = $1", [userId]);
  return {
    newlyOpened: inserted.length > 0,
    piece: piece ? { position: piece.position, mediaId: piece.media_id } : null,
    openedCount: counts?.n ?? 0,
    total: 24,
  };
}

export async function getPuzzleForUser(userId: string | null): Promise<PuzzleState> {
  const settings = await getSettings();
  const pieces = await query<{ position: number; media_id: string | null; day_number: number | null; opened: boolean }>(
    `select pp.position, pp.media_id, d.day_number,
            (p.id is not null) as opened
       from puzzle_pieces pp
       left join calendar_days d on d.id = pp.calendar_day_id
       left join user_progress p on p.calendar_day_id = pp.calendar_day_id and p.user_id = $1
      order by pp.position`,
    [userId],
  );
  const isAdmin = userId === null;
  const list = Array.from({ length: 24 }, (_, position) => {
    const p = pieces.find((x) => x.position === position);
    const unlocked = isAdmin || !!p?.opened;
    return {
      position,
      unlocked,
      mediaId: unlocked ? (p?.media_id ?? null) : null,
      day: unlocked ? (p?.day_number ?? null) : null,
    };
  });
  const unlockedCount = list.filter((p) => p.unlocked).length;
  // L'image finale n'est révélée qu'une fois les 24 cases découvertes.
  const openedTotal = userId
    ? ((await queryOne<{ n: number }>("select count(*)::int as n from user_progress where user_id = $1", [userId]))?.n ?? 0)
    : 24;
  const complete = openedTotal >= 24;
  return {
    cols: 4,
    rows: 6,
    hasImage: !!settings.puzzleImageMediaId,
    pieces: list,
    unlockedCount,
    complete,
    fullImageMediaId: complete ? settings.puzzleImageMediaId : null,
    finalMessage: complete ? settings.finalMessage : null,
  };
}

export async function getVouchersForUser(userId: string) {
  const rows = await query<DayRow & { opened_at: Date; redeemed_at: Date | null }>(
    `select d.*, p.opened_at, p.redeemed_at
       from user_progress p join calendar_days d on d.id = p.calendar_day_id
      where p.user_id = $1 and d.surprise_type = any($2)
      order by d.day_number`,
    [userId, VOUCHER_TYPES],
  );
  return rows
    .filter((r) => isAvailable(r))
    .map((r) => ({
      day: r.day_number,
      title: r.title,
      message: r.message,
      description: r.surprise_description,
      type: r.surprise_type,
      redeemedAt: r.redeemed_at?.toISOString() ?? null,
    }));
}

export async function setVoucherRedeemed(userId: string, dayNumber: number, redeemed: boolean) {
  const row = await getDayRow(dayNumber);
  if (!isAvailable(row) || !VOUCHER_TYPES.includes(row.surprise_type as never)) throw new HttpError(404, "Bon introuvable.");
  const r = await query(
    "update user_progress set redeemed_at = $3 where user_id = $1 and calendar_day_id = $2 returning id",
    [userId, row.id, redeemed ? new Date() : null],
  );
  if (!r.length) throw new HttpError(404, "Bon introuvable.");
}

/* ------------------------------------------------------------------ */
/* Administration                                                      */
/* ------------------------------------------------------------------ */

export async function getAdminCalendar() {
  const now = serverNow();
  const days = await query<
    DayRow & { media_count: number; photo_count: number; video_count: number; opened_at: Date | null; piece_position: number | null }
  >(
    `select d.*,
            (select count(*)::int from media m where m.calendar_day_id = d.id and m.status = 'ready' and m.kind in ('photo','video','audio')) as media_count,
            (select count(*)::int from media m where m.calendar_day_id = d.id and m.status = 'ready' and m.kind = 'photo') as photo_count,
            (select count(*)::int from media m where m.calendar_day_id = d.id and m.status = 'ready' and m.kind = 'video') as video_count,
            (select p.opened_at from user_progress p join users u on u.id = p.user_id and u.role = 'recipient' where p.calendar_day_id = d.id) as opened_at,
            (select position from puzzle_pieces pp where pp.calendar_day_id = d.id) as piece_position
       from calendar_days d order by d.day_number`,
  );
  return {
    serverNow: now.toISOString(),
    days: days.map((d) => ({
      day: d.day_number,
      chapter: d.chapter,
      title: d.title,
      message: d.message,
      surpriseDescription: d.surprise_description,
      surpriseType: d.surprise_type,
      externalUrl: d.external_url,
      unlockAt: d.unlock_at.toISOString(),
      publicationStatus: d.publication_status,
      available: isAvailable(d, now),
      openedAt: d.opened_at?.toISOString() ?? null,
      mediaCount: d.media_count,
      photoCount: d.photo_count,
      videoCount: d.video_count,
      piecePosition: d.piece_position,
      missing: [
        !d.title.trim() && "titre",
        !d.message.trim() && "message",
        !d.surprise_description.trim() && "description",
        (d.surprise_type === "photo" && d.photo_count === 0 && "photo") || null,
        (d.surprise_type === "video" && d.video_count === 0 && "vidéo") || null,
        (d.surprise_type === "lien" && !d.external_url && "lien") || null,
      ].filter(Boolean) as string[],
      updatedAt: d.updated_at.toISOString(),
    })),
  };
}

export type DayUpdate = {
  chapter?: number;
  title?: string;
  message?: string;
  surpriseDescription?: string;
  surpriseType?: string;
  externalUrl?: string | null;
  unlockAt?: string;
  publicationStatus?: "draft" | "published";
  piecePosition?: number;
};

export async function updateDay(dayNumber: number, input: DayUpdate) {
  const row = await getDayRow(dayNumber);
  const v = validateDayUpdate(input);
  await transaction(async (c) => {
    await c.query(
      `update calendar_days set
         chapter = coalesce($2, chapter),
         title = coalesce($3, title),
         message = coalesce($4, message),
         surprise_description = coalesce($5, surprise_description),
         surprise_type = coalesce($6, surprise_type),
         external_url = case when $7::boolean then $8 else external_url end,
         unlock_at = coalesce($9, unlock_at),
         publication_status = coalesce($10, publication_status),
         updated_at = now()
       where id = $1`,
      [
        row.id,
        v.chapter ?? null,
        v.title ?? null,
        v.message ?? null,
        v.surpriseDescription ?? null,
        v.surpriseType ?? null,
        v.externalUrl !== undefined,
        v.externalUrl ?? null,
        v.unlockAt ?? null,
        v.publicationStatus ?? null,
      ],
    );
    if (v.piecePosition !== undefined) {
      // Échange des pièces : la position demandée est retirée à l'autre jour, qui reçoit l'ancienne.
      const cur = await c.query<{ position: number }>("select position from puzzle_pieces where calendar_day_id = $1", [row.id]);
      const oldPos = cur.rows[0]?.position;
      if (oldPos !== v.piecePosition) {
        const other = await c.query<{ calendar_day_id: number | null }>("select calendar_day_id from puzzle_pieces where position = $1", [
          v.piecePosition,
        ]);
        const otherDay = other.rows[0]?.calendar_day_id ?? null;
        await c.query("update puzzle_pieces set calendar_day_id = null where calendar_day_id = $1 or position = $2", [row.id, v.piecePosition]);
        await c.query(
          "insert into puzzle_pieces (position, calendar_day_id) values ($1, $2) on conflict (position) do update set calendar_day_id = excluded.calendar_day_id",
          [v.piecePosition, row.id],
        );
        if (oldPos !== undefined && otherDay !== null) {
          await c.query("update puzzle_pieces set calendar_day_id = $2 where position = $1", [oldPos, otherDay]);
        }
      }
    }
  });
}

function validateDayUpdate(input: DayUpdate): DayUpdate {
  const out: DayUpdate = {};
  const str = (v: unknown, max: number, field: string) => {
    if (typeof v !== "string") throw new HttpError(400, `Champ invalide : ${field}`);
    if (v.length > max) throw new HttpError(400, `Champ trop long : ${field}`);
    return v;
  };
  if (input.chapter !== undefined) {
    if (![1, 2, 3, 4].includes(Number(input.chapter))) throw new HttpError(400, "Chapitre invalide.");
    out.chapter = Number(input.chapter);
  }
  if (input.title !== undefined) out.title = str(input.title, 200, "titre");
  if (input.message !== undefined) out.message = str(input.message, 2000, "message");
  if (input.surpriseDescription !== undefined) out.surpriseDescription = str(input.surpriseDescription, 20000, "description");
  if (input.surpriseType !== undefined) {
    if (!SURPRISE_TYPES.some((t) => t.value === input.surpriseType)) throw new HttpError(400, "Type de surprise invalide.");
    out.surpriseType = input.surpriseType;
  }
  if (input.externalUrl !== undefined) {
    const u = input.externalUrl ? str(input.externalUrl, 2000, "lien").trim() : "";
    if (u && !/^https:\/\//i.test(u)) throw new HttpError(400, "Le lien doit commencer par https://");
    out.externalUrl = u || null;
  }
  if (input.unlockAt !== undefined) {
    const d = new Date(String(input.unlockAt));
    if (Number.isNaN(d.getTime())) throw new HttpError(400, "Date de disponibilité invalide.");
    out.unlockAt = d.toISOString();
  }
  if (input.publicationStatus !== undefined) {
    if (input.publicationStatus !== "draft" && input.publicationStatus !== "published") throw new HttpError(400, "Statut invalide.");
    out.publicationStatus = input.publicationStatus;
  }
  if (input.piecePosition !== undefined) {
    const p = Number(input.piecePosition);
    if (!Number.isInteger(p) || p < 0 || p > 23) throw new HttpError(400, "Pièce de puzzle invalide.");
    out.piecePosition = p;
  }
  return out;
}

export type AdminMedia = { id: string; kind: string; mimeType: string; url: string; fileSize: number; originalName: string | null };

export async function getDayMediaAdmin(dayNumber: number): Promise<AdminMedia[]> {
  const rows = await query<{ id: string; kind: string; mime_type: string; file_size: number; original_name: string | null }>(
    `select m.id, m.kind, m.mime_type, m.file_size, m.original_name
       from media m join calendar_days d on d.id = m.calendar_day_id
      where d.day_number = $1 and m.status = 'ready' and m.kind in ('photo', 'video', 'audio')
      order by m.sort_order, m.created_at`,
    [dayNumber],
  );
  return rows.map((m) => ({
    id: m.id,
    kind: m.kind,
    mimeType: m.mime_type,
    url: `/api/media/${m.id}`,
    fileSize: m.file_size,
    originalName: m.original_name,
  }));
}
