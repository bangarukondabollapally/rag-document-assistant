import { useState, type ReactNode } from "react";
import { useMediaQuery } from "../state/useMediaQuery";
import { CloseIcon, FileIcon, MenuIcon, NewChatIcon } from "./Icons";
import { Sheet } from "./Sheet";
import styles from "./AppShell.module.css";

interface AppShellProps {
  documentName: string | null;
  /** With no messages yet, the greeting and the input sit together in the middle. */
  centered: boolean;
  sourcesOpen: boolean;
  onSourcesOpenChange: (open: boolean) => void;
  onNewChat: () => void;
  sidebar: ReactNode;
  conversation: ReactNode;
  input: ReactNode;
  sources: ReactNode;
}

export function AppShell({
  documentName,
  centered,
  sourcesOpen,
  onSourcesOpenChange,
  onNewChat,
  sidebar,
  conversation,
  input,
  sources,
}: AppShellProps) {
  const sidebarInline = useMediaQuery("(min-width: 768px)");
  const sourcesInline = useMediaQuery("(min-width: 1180px)");
  const [menuOpen, setMenuOpen] = useState(false);
  const showSources = sourcesInline && sourcesOpen;

  return (
    <div className={`${styles.shell} ${showSources ? styles.withSources : ""}`}>
      {sidebarInline ? (
        <aside className={styles.sidebar} aria-label="Documents">
          {sidebar}
        </aside>
      ) : (
        <Sheet open={menuOpen} side="left" label="Documents" onClose={() => setMenuOpen(false)}>
          <div
            className={styles.drawer}
            // Opening a chat or starting a new one closes the drawer, as on a phone you'd expect.
            onClick={(event) => {
              if ((event.target as Element).closest("[data-closes-menu]")) setMenuOpen(false);
            }}
          >
            <button
              type="button"
              className={styles.drawerClose}
              aria-label="Close documents"
              onClick={() => setMenuOpen(false)}
            >
              <CloseIcon />
            </button>
            {sidebar}
          </div>
        </Sheet>
      )}

      <main className={styles.main}>
        <header className={styles.header}>
          {!sidebarInline && (
            <button type="button" className={styles.iconButton} aria-label="Open documents" onClick={() => setMenuOpen(true)}>
              <MenuIcon />
            </button>
          )}
          <p className={styles.context}>
            {documentName ? (
              <>
                <FileIcon />
                <span className={styles.contextName}>{documentName}</span>
              </>
            ) : (
              <span className={styles.contextMuted}>No document selected</span>
            )}
          </p>
          {!sidebarInline && (
            <button type="button" className={styles.iconButton} aria-label="New chat" onClick={onNewChat}>
              <NewChatIcon />
            </button>
          )}
        </header>
        <div className={`${styles.stage} ${centered ? styles.centered : ""}`}>
          <div className={styles.scroll}>{conversation}</div>
          {input}
        </div>
      </main>

      {sourcesInline ? (
        showSources && (
          <aside className={styles.sources} aria-label="Sources">
            {sources}
          </aside>
        )
      ) : (
        <Sheet open={sourcesOpen} side="right" label="Sources" onClose={() => onSourcesOpenChange(false)}>
          {sources}
        </Sheet>
      )}
    </div>
  );
}
