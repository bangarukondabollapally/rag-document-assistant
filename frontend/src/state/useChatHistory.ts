import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Turn } from "./conversation";
import {
  cleanTitle,
  HISTORY_KEY,
  loadHistory,
  newSessionId,
  saveHistory,
  settleTurns,
  sortSessions,
  titleFrom,
  type ChatSession,
} from "./history";

export interface ChatHistory {
  sessions: ChatSession[];
  activeId: string | null;
  /** A storage problem, such as a full or disabled browser storage. */
  notice: { tone: "info" | "error"; text: string } | null;
  setActiveId: (id: string | null) => void;
  create: (question: string) => string;
  saveTurns: (id: string, turns: Turn[]) => void;
  rename: (id: string, title: string) => void;
  togglePin: (id: string) => void;
  remove: (id: string) => void;
  dismissNotice: () => void;
}

export function useChatHistory(): ChatHistory {
  const [sessions, setSessions] = useState<ChatSession[]>(loadHistory);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [notice, setNotice] = useState<ChatHistory["notice"]>(null);
  // The latest list, so each change builds on the one before it within the same tick.
  const latest = useRef(sessions);

  /** Applies a change and writes it to storage straight away. */
  const commit = useCallback((change: (current: ChatSession[]) => ChatSession[]) => {
    const next = change(latest.current);
    const result = saveHistory(next);
    if (!result.ok) {
      setNotice({ tone: "error", text: "Chat history couldn't be saved. Browser storage may be full or turned off." });
      latest.current = next;
      setSessions(next);
      return;
    }
    if (result.sessions.length < next.length) {
      setNotice({ tone: "info", text: "Older chats were removed to make room in browser storage." });
    }
    latest.current = result.sessions;
    setSessions(result.sessions);
  }, []);

  // Keeps two open tabs in step. Another tab's write is only read here, never written back.
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== HISTORY_KEY) return;
      latest.current = loadHistory();
      setSessions(latest.current);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const update = useCallback(
    (id: string, change: (session: ChatSession) => ChatSession) =>
      commit((current) => current.map((session) => (session.id === id ? change(session) : session))),
    [commit],
  );

  const create = useCallback((question: string) => {
    const now = Date.now();
    const session: ChatSession = { id: newSessionId(), title: titleFrom(question), pinned: false, createdAt: now, updatedAt: now, turns: [] };
    commit((current) => [session, ...current]);
    setActiveId(session.id);
    return session.id;
  }, [commit]);

  const saveTurns = useCallback(
    (id: string, turns: Turn[]) => update(id, (session) => ({ ...session, turns: settleTurns(turns), updatedAt: Date.now() })),
    [update],
  );

  const rename = useCallback(
    (id: string, title: string) => {
      const cleaned = cleanTitle(title);
      if (cleaned) update(id, (session) => ({ ...session, title: cleaned }));
    },
    [update],
  );

  const togglePin = useCallback((id: string) => update(id, (session) => ({ ...session, pinned: !session.pinned })), [update]);

  const remove = useCallback(
    (id: string) => {
      commit((current) => current.filter((session) => session.id !== id));
      setActiveId((current) => (current === id ? null : current));
    },
    [commit],
  );

  const dismissNotice = useCallback(() => setNotice(null), []);
  const sorted = useMemo(() => sortSessions(sessions), [sessions]);

  return {
    sessions: sorted,
    activeId,
    notice,
    setActiveId,
    create,
    saveTurns,
    rename,
    togglePin,
    remove,
    dismissNotice,
  };
}
