import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { groupSessions, type ChatSession } from "../state/history";
import type { ChatHistory as History } from "../state/useChatHistory";
import { CloseIcon, MoreIcon, PinIcon, RenameIcon, TrashIcon } from "./Icons";
import styles from "./ChatHistory.module.css";

interface ChatItemProps {
  session: ChatSession;
  active: boolean;
  onSelect: () => void;
  onRename: (title: string) => void;
  onTogglePin: () => void;
  onDelete: () => void;
}

function ChatItem({ session, active, onSelect, onRename, onTogglePin, onDelete }: ChatItemProps) {
  const [mode, setMode] = useState<"idle" | "menu" | "rename" | "delete">("idle");
  const [draft, setDraft] = useState(session.title);
  const item = useRef<HTMLLIElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  // The menu closes on a click elsewhere or on Escape.
  useEffect(() => {
    if (mode !== "menu") return;
    function close(event: Event) {
      const key = event.type === "keydown" ? (event as globalThis.KeyboardEvent).key : null;
      if (event.type === "keydown" && key !== "Escape") return;
      if (event.type === "mousedown" && item.current?.contains(event.target as Node)) return;
      setMode("idle");
      if (key === "Escape") trigger.current?.focus();
    }
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [mode]);

  function finishRename(save: boolean) {
    if (save) onRename(draft);
    setMode("idle");
  }

  function handleRenameKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") finishRename(true);
    if (event.key === "Escape") finishRename(false);
  }

  return (
    <li ref={item} className={`${styles.item} ${active ? styles.active : ""} ${mode === "menu" ? styles.menuOpen : ""}`}>
      {mode === "rename" ? (
        <input
          className={styles.renameInput}
          aria-label="Chat name"
          value={draft}
          maxLength={80}
          // Focus moves to the field the user just asked to edit.
          autoFocus
          onFocus={(event) => event.target.select()}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={handleRenameKey}
          onBlur={() => finishRename(true)}
        />
      ) : (
        <button
          type="button"
          className={styles.open}
          aria-current={active ? "page" : undefined}
          data-closes-menu
          onClick={onSelect}
        >
          {session.pinned && (
            <span className={styles.pin} aria-hidden="true">
              <PinIcon />
            </span>
          )}
          <span className={styles.title}>{session.title}</span>
        </button>
      )}

      {mode !== "rename" && (
        <button
          ref={trigger}
          type="button"
          className={styles.more}
          aria-label={`Options for ${session.title}`}
          aria-expanded={mode === "menu"}
          onClick={() => setMode(mode === "menu" ? "idle" : "menu")}
        >
          <MoreIcon />
        </button>
      )}

      {mode === "menu" && (
        <div className={styles.menu}>
          <button
            type="button"
            onClick={() => {
              setDraft(session.title);
              setMode("rename");
            }}
          >
            <RenameIcon />
            Rename
          </button>
          <button
            type="button"
            onClick={() => {
              onTogglePin();
              setMode("idle");
            }}
          >
            <PinIcon />
            {session.pinned ? "Unpin" : "Pin"}
          </button>
          <button type="button" className={styles.danger} onClick={() => setMode("delete")}>
            <TrashIcon />
            Delete
          </button>
        </div>
      )}

      {mode === "delete" && (
        <div className={styles.confirm} role="group" aria-label={`Delete ${session.title}`}>
          <span>Delete this chat?</span>
          <div>
            <button type="button" className={styles.confirmDelete} onClick={onDelete}>
              Delete chat
            </button>
            <button type="button" onClick={() => setMode("idle")}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

interface ChatHistoryProps {
  history: History;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

export function ChatHistory({ history, onSelect, onDelete }: ChatHistoryProps) {
  const { sessions, activeId, notice } = history;

  return (
    <section className={styles.history} aria-label="Chat history">
      <h2 className="sr-only">Chats</h2>
      {sessions.length === 0 && <p className={styles.empty}>Your chats will appear here.</p>}

      {groupSessions(sessions).map((group) => (
        <div key={group.label} className={styles.group}>
          <h3 className={styles.groupLabel}>{group.label}</h3>
          <ul className={styles.list}>
            {group.sessions.map((session) => (
              <ChatItem
                key={session.id}
                session={session}
                active={session.id === activeId}
                onSelect={() => onSelect(session.id)}
                onRename={(title) => history.rename(session.id, title)}
                onTogglePin={() => history.togglePin(session.id)}
                onDelete={() => onDelete(session.id)}
              />
            ))}
          </ul>
        </div>
      ))}

      {notice && (
        <p className={`${styles.notice} ${notice.tone === "error" ? styles.noticeError : ""}`} role="status">
          <span>{notice.text}</span>
          <button type="button" aria-label="Dismiss" onClick={history.dismissNotice}>
            <CloseIcon />
          </button>
        </p>
      )}
    </section>
  );
}
