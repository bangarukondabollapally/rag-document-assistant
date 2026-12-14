import { describe, expect, it, vi } from "vitest";
import type { Turn } from "../state/conversation";
import {
  HISTORY_KEY,
  limitSessions,
  loadHistory,
  groupSessions,
  parseHistory,
  saveHistory,
  settleTurns,
  sortSessions,
  titleFrom,
  type ChatSession,
} from "../state/history";

function turn(overrides: Partial<Turn> = {}): Turn {
  return {
    id: 1,
    question: "What is it?",
    documentCount: 1,
    stage: "complete",
    sources: [],
    answer: "An answer.",
    outcome: "answered",
    retrievalMs: 10,
    generationMs: 20,
    model: "m",
    error: null,
    ...overrides,
  };
}

function session(id: string, overrides: Partial<ChatSession> = {}): ChatSession {
  return { id, title: id, pinned: false, createdAt: 1, updatedAt: 1, turns: [turn()], ...overrides };
}

describe("chat history", () => {
  it("names a chat after its first question, on one short line", () => {
    expect(titleFrom("  What   is\nRAG? ")).toBe("What is RAG?");
    expect(titleFrom("x".repeat(100))).toHaveLength(60);
    expect(titleFrom("   ")).toBe("New chat");
  });

  it("restores a question that was still streaming as stopped", () => {
    const [settled] = settleTurns([turn({ stage: "generating", answer: "Part" })]);
    expect(settled).toMatchObject({ stage: "stopped", answer: "Part" });
  });

  it("puts pinned chats first, then the most recent", () => {
    const sorted = sortSessions([session("old", { updatedAt: 1 }), session("new", { updatedAt: 5 }), session("pin", { pinned: true })]);
    expect(sorted.map((chat) => chat.id)).toEqual(["pin", "new", "old"]);
  });

  it("rejects data that isn't a history, and drops malformed chats and turns", () => {
    expect(parseHistory(null)).toBeNull();
    expect(parseHistory({ sessions: "no" })).toBeNull();
    const parsed = parseHistory({
      sessions: [
        { id: "a", title: "  Kept  ", turns: [turn(), { question: 5 }, { ...turn({ id: 2 }), stage: "bogus" }] },
        { title: "no id", turns: [] },
        { id: "a", title: "duplicate", turns: [] },
      ],
    });
    expect(parsed).toHaveLength(1);
    expect(parsed?.[0]?.title).toBe("Kept");
    expect(parsed?.[0]?.turns.map((kept) => kept.stage)).toEqual(["complete", "stopped"]);
  });

  it("groups chats as chat apps do: pinned, then by when they were last used", () => {
    const now = new Date(2026, 11, 14, 15, 0).getTime();
    const at = (daysAgo: number) => new Date(2026, 11, 14 - daysAgo, 9, 0).getTime();
    const groups = groupSessions(
      [
        session("today", { updatedAt: at(0) }),
        session("yesterday", { updatedAt: at(1) }),
        session("week", { updatedAt: at(5) }),
        session("month", { updatedAt: at(20) }),
        session("old", { updatedAt: at(90) }),
        session("pinned-old", { updatedAt: at(90), pinned: true }),
      ],
      now,
    );
    expect(groups.map((group) => [group.label, group.sessions.map((chat) => chat.id)])).toEqual([
      ["Pinned", ["pinned-old"]],
      ["Today", ["today"]],
      ["Yesterday", ["yesterday"]],
      ["Previous 7 days", ["week"]],
      ["Previous 30 days", ["month"]],
      ["Older", ["old"]],
    ]);
  });

  it("leaves out groups with no chats", () => {
    expect(groupSessions([]).length).toBe(0);
  });

  it("keeps pinned chats when trimming to the limit", () => {
    const chats = [session("pin", { pinned: true, updatedAt: 0 }), session("a", { updatedAt: 3 }), session("b", { updatedAt: 2 })];
    expect(limitSessions(chats, 1).map((chat) => chat.id)).toEqual(["pin", "a"]);
  });

  it("saves and loads, dropping the oldest unpinned chats when storage is full", () => {
    const real = Storage.prototype.setItem;
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (this: Storage, key, value) {
      if (value.length > 600) throw new DOMException("full", "QuotaExceededError");
      real.call(this, key, value);
    });
    const result = saveHistory([session("pin", { pinned: true }), session("old", { updatedAt: 1 }), session("new", { updatedAt: 9 })]);
    setItem.mockRestore();

    expect(result.ok && result.sessions.map((chat) => chat.id)).toEqual(["pin"]);
    expect(loadHistory().map((chat) => chat.id)).toEqual(["pin"]);
    expect(localStorage.getItem(HISTORY_KEY)).toContain('"pin"');
  });

  it("starts empty when the stored history is unreadable", () => {
    localStorage.setItem(HISTORY_KEY, "not json");
    expect(loadHistory()).toEqual([]);
  });
});
