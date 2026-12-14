import type { Source } from "../api/types";
import { isBusy, type Turn, type TurnStage } from "./conversation";

/**
 * Chat history is kept in this browser only. There's no sign-in, so storing chats on the
 * server would show every visitor's chats to everyone.
 */
export const HISTORY_KEY = "rag.chatHistory.v1";
const FORMAT = "rag-document-assistant/chat-history";
const VERSION = 1;
const MAX_TITLE = 80;
/** Unpinned chats beyond this are dropped, oldest first. */
export const MAX_CHATS = 200;

export interface ChatSession {
  id: string;
  title: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
  turns: Turn[];
}

export function newSessionId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** A chat is named after its first question, shortened to one line. */
export function titleFrom(question: string): string {
  const line = question.replace(/\s+/g, " ").trim();
  if (!line) return "New chat";
  return line.length > 60 ? `${line.slice(0, 59).trimEnd()}…` : line;
}

export function cleanTitle(title: string): string | null {
  const line = title.replace(/\s+/g, " ").trim();
  return line ? line.slice(0, MAX_TITLE) : null;
}

/** A question still streaming when saved is restored as stopped, never as in progress. */
export function settleTurns(turns: Turn[]): Turn[] {
  return turns.map((turn) => (isBusy(turn) ? { ...turn, stage: "stopped" as const } : turn));
}

/** Pinned chats first, then the most recently used. */
export function sortSessions(sessions: ChatSession[]): ChatSession[] {
  return [...sessions].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
}

// ── Validation: stored and imported data are untrusted ───────────────

const STAGES: TurnStage[] = ["retrieving", "generating", "complete", "stopped", "failed"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function numberOr<T>(value: unknown, fallback: T): number | T {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function stringOr<T>(value: unknown, fallback: T): string | T {
  return typeof value === "string" ? value : fallback;
}

function parseSource(raw: unknown): Source | null {
  if (!isRecord(raw) || typeof raw.text !== "string") return null;
  return {
    rank: numberOr(raw.rank, 0),
    document_id: stringOr(raw.document_id, ""),
    document: stringOr(raw.document, "Document"),
    page: numberOr(raw.page, null),
    distance: numberOr(raw.distance, 0),
    text: raw.text,
  };
}

function parseTurn(raw: unknown): Turn | null {
  if (!isRecord(raw) || typeof raw.question !== "string" || typeof raw.id !== "number") return null;
  const stage = STAGES.includes(raw.stage as TurnStage) ? (raw.stage as TurnStage) : "stopped";
  const sources = Array.isArray(raw.sources)
    ? raw.sources.map(parseSource).filter((source): source is Source => source !== null)
    : null;
  const error =
    isRecord(raw.error) && typeof raw.error.message === "string" && typeof raw.error.code === "string"
      ? ({
          code: raw.error.code,
          message: raw.error.message,
          stage: raw.error.stage === "generating" ? "generating" : "retrieving",
        } as Turn["error"])
      : null;
  return {
    id: raw.id,
    question: raw.question,
    documentCount: numberOr(raw.documentCount, 1),
    stage,
    sources,
    answer: stringOr(raw.answer, ""),
    outcome: raw.outcome === "answered" || raw.outcome === "not_found" ? raw.outcome : null,
    retrievalMs: numberOr(raw.retrievalMs, null),
    generationMs: numberOr(raw.generationMs, null),
    model: stringOr(raw.model, null),
    error: stage === "failed" ? error : null,
  };
}

function parseSession(raw: unknown): ChatSession | null {
  if (!isRecord(raw) || typeof raw.id !== "string" || !raw.id || !Array.isArray(raw.turns)) return null;
  const turns = settleTurns(raw.turns.map(parseTurn).filter((turn): turn is Turn => turn !== null));
  const createdAt = numberOr(raw.createdAt, Date.now());
  return {
    id: raw.id,
    title: (typeof raw.title === "string" && cleanTitle(raw.title)) || titleFrom(turns[0]?.question ?? ""),
    pinned: raw.pinned === true,
    createdAt,
    updatedAt: numberOr(raw.updatedAt, createdAt),
    turns,
  };
}

/** Reads a stored history. Returns null when it isn't one. */
export function parseHistory(raw: unknown): ChatSession[] | null {
  if (!isRecord(raw) || !Array.isArray(raw.sessions)) return null;
  const seen = new Set<string>();
  return raw.sessions
    .map(parseSession)
    .filter((session): session is ChatSession => session !== null && !seen.has(session.id) && Boolean(seen.add(session.id)));
}

// ── Storage ──────────────────────────────────────────────────────────

export function serializeHistory(sessions: ChatSession[]): string {
  return JSON.stringify({ format: FORMAT, version: VERSION, sessions });
}

export function loadHistory(): ChatSession[] {
  try {
    const stored = localStorage.getItem(HISTORY_KEY);
    return stored ? sortSessions(parseHistory(JSON.parse(stored)) ?? []) : [];
  } catch {
    return [];
  }
}

/** Keeps every pinned chat and the newest unpinned ones up to the limit. */
export function limitSessions(sessions: ChatSession[], max = MAX_CHATS): ChatSession[] {
  const unpinned = sortSessions(sessions.filter((session) => !session.pinned));
  if (unpinned.length <= max) return sessions;
  const dropped = new Set(unpinned.slice(max).map((session) => session.id));
  return sessions.filter((session) => !dropped.has(session.id));
}

export type SaveResult = { ok: true; sessions: ChatSession[] } | { ok: false };

/**
 * Writes the history. When storage is full, the oldest unpinned chats are dropped until it
 * fits, and the shorter list is returned so the UI can match what was kept.
 */
export function saveHistory(sessions: ChatSession[]): SaveResult {
  let kept = limitSessions(sessions);
  for (;;) {
    try {
      localStorage.setItem(HISTORY_KEY, serializeHistory(kept));
      return { ok: true, sessions: kept };
    } catch {
      const oldest = sortSessions(kept.filter((session) => !session.pinned)).pop();
      if (!oldest) return { ok: false };
      kept = kept.filter((session) => session.id !== oldest.id);
    }
  }
}

export interface ChatGroup {
  label: string;
  sessions: ChatSession[];
}

/** Pinned chats, then the rest by when they were last used, as chat apps list them. */
export function groupSessions(sessions: ChatSession[], now = Date.now()): ChatGroup[] {
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  const day = 24 * 60 * 60 * 1000;
  const buckets: [string, number][] = [
    ["Today", startOfToday],
    ["Yesterday", startOfToday - day],
    ["Previous 7 days", startOfToday - 7 * day],
    ["Previous 30 days", startOfToday - 30 * day],
    ["Older", -Infinity],
  ];
  const sorted = sortSessions(sessions);
  const groups: ChatGroup[] = [{ label: "Pinned", sessions: sorted.filter((session) => session.pinned) }];
  for (const [label] of buckets) groups.push({ label, sessions: [] });
  for (const session of sorted) {
    if (session.pinned) continue;
    const index = buckets.findIndex(([, since]) => session.updatedAt >= since);
    groups[index + 1]!.sessions.push(session);
  }
  return groups.filter((group) => group.sessions.length > 0);
}
