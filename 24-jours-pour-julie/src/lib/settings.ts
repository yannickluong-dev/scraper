import { query, queryOne } from "./db";

export type Chapter = { title: string; subtitle: string };

export type Settings = {
  applicationTitle: string;
  recipientName: string;
  subtitle: string;
  loginTitle: string;
  welcomeMessage: string;
  pinErrorMessage: string;
  introductionLetter: string;
  startDate: string;
  timezone: string;
  snowEnabled: boolean;
  animationsEnabled: boolean;
  musicEnabled: boolean;
  musicMediaId: string | null;
  finalMessage: string;
  signature: string;
  puzzleImageMediaId: string | null;
  chapters: Chapter[];
  updatedAt: string;
};

type Row = {
  application_title: string;
  recipient_name: string;
  subtitle: string;
  login_title: string;
  welcome_message: string;
  pin_error_message: string;
  introduction_letter: string;
  start_date: string;
  timezone: string;
  snow_enabled: boolean;
  animations_enabled: boolean;
  music_enabled: boolean;
  music_media_id: string | null;
  final_message: string;
  signature: string;
  puzzle_image_media_id: string | null;
  chapters: Chapter[];
  updated_at: Date;
};

export async function getSettings(): Promise<Settings> {
  const r = await queryOne<Row>("select * from settings where id = 1");
  if (!r) throw new Error("Paramètres introuvables");
  return {
    applicationTitle: r.application_title,
    recipientName: r.recipient_name,
    subtitle: r.subtitle,
    loginTitle: r.login_title,
    welcomeMessage: r.welcome_message,
    pinErrorMessage: r.pin_error_message,
    introductionLetter: r.introduction_letter,
    startDate: r.start_date,
    timezone: r.timezone,
    snowEnabled: r.snow_enabled,
    animationsEnabled: r.animations_enabled,
    musicEnabled: r.music_enabled,
    musicMediaId: r.music_media_id,
    finalMessage: r.final_message,
    signature: r.signature,
    puzzleImageMediaId: r.puzzle_image_media_id,
    chapters: r.chapters,
    updatedAt: r.updated_at.toISOString(),
  };
}

/** Sous-ensemble visible sur l'écran de connexion (avant authentification). */
export async function getPublicSettings() {
  const s = await getSettings();
  return { loginTitle: s.loginTitle, pinErrorMessage: s.pinErrorMessage, snowEnabled: s.snowEnabled, applicationTitle: s.applicationTitle };
}

const COLUMNS: Record<string, string> = {
  applicationTitle: "application_title",
  recipientName: "recipient_name",
  subtitle: "subtitle",
  loginTitle: "login_title",
  welcomeMessage: "welcome_message",
  pinErrorMessage: "pin_error_message",
  introductionLetter: "introduction_letter",
  startDate: "start_date",
  timezone: "timezone",
  snowEnabled: "snow_enabled",
  animationsEnabled: "animations_enabled",
  musicEnabled: "music_enabled",
  finalMessage: "final_message",
  signature: "signature",
  chapters: "chapters",
};

export async function updateSettings(patch: Partial<Record<keyof typeof COLUMNS, unknown>>): Promise<void> {
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [key, column] of Object.entries(COLUMNS)) {
    if (!(key in patch)) continue;
    let v = (patch as Record<string, unknown>)[key];
    if (key === "chapters") v = JSON.stringify(v);
    values.push(v);
    sets.push(`${column} = $${values.length}`);
  }
  if (!sets.length) return;
  await query(`update settings set ${sets.join(", ")}, updated_at = now() where id = 1`, values);
}
