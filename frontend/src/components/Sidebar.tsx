import { useState, type ReactNode } from "react";
import type { DocumentSummary, IndexStatus, Workspace } from "../api/types";
import type { DocumentsState, PendingAction } from "../state/useDocuments";
import { CheckIcon, LogoMark, NewChatIcon } from "./Icons";
import { UploadButton } from "./UploadButton";
import styles from "./Sidebar.module.css";

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes}m ${seconds % 60}s` : `${seconds}s`;
}

function statusText(document: DocumentSummary, pending: PendingAction | undefined): string {
  if (pending === "deleting") return "Deleting…";
  switch (document.status) {
    case "uploaded":
      return "Waiting to index";
    case "indexing":
      return "Indexing…";
    case "failed":
      return "Failed";
    case "ready": {
      const pages = document.pages_indexed ?? 0;
      return `Ready · ${pages.toLocaleString()} ${pages === 1 ? "page" : "pages"}`;
    }
  }
}

interface DocumentItemProps {
  document: DocumentSummary;
  checked: boolean;
  pending: PendingAction | undefined;
  onToggle: () => void;
  onDelete: () => void;
  onReindex: () => void;
}

function DocumentItem({ document, checked, pending, onToggle, onDelete, onReindex }: DocumentItemProps) {
  const [confirming, setConfirming] = useState<"delete" | "reindex" | null>(null);
  const processing = document.status === "uploaded" || document.status === "indexing";
  const statusClass = processing || pending === "deleting" ? styles.processing : styles[document.status];

  return (
    <li className={`${styles.document} ${checked ? styles.checked : ""}`}>
      <label className={styles.documentSelect}>
        <span className={styles.checkbox}>
          <input type="checkbox" checked={checked} disabled={document.status !== "ready"} onChange={onToggle} />
          <CheckIcon />
        </span>
        <span className={styles.documentName}>{document.name}</span>
      </label>
      <div className={styles.documentBody}>
        <div className={`${styles.status} ${statusClass}`}>{statusText(document, pending)}</div>
        {processing && <span className={styles.progress} aria-hidden="true" />}
        {document.status === "failed" && document.error && <p className={styles.errorText}>{document.error}</p>}

        {!processing && !pending && confirming === null && (
          <div className={`${styles.actions} ${document.status === "failed" ? styles.alwaysShown : ""}`}>
            {document.status === "failed" ? (
              <button type="button" className={styles.action} onClick={onReindex}>
                Retry indexing
              </button>
            ) : (
              <button type="button" className={styles.action} onClick={() => setConfirming("reindex")}>
                Reindex
              </button>
            )}
            <button type="button" className={styles.action} onClick={() => setConfirming("delete")}>
              Delete
            </button>
          </div>
        )}

        {!pending && confirming !== null && (
          <div className={styles.confirmBox} role="group" aria-label={`Confirm for ${document.name}`}>
            <span className={styles.confirmText}>
              {confirming === "delete" ? "Delete this document?" : "Rebuild this document's index?"}
            </span>
            <div className={`${styles.actions} ${styles.alwaysShown}`}>
              <button
                type="button"
                className={`${styles.action} ${styles.confirm}`}
                onClick={() => {
                  setConfirming(null);
                  if (confirming === "delete") onDelete();
                  else onReindex();
                }}
              >
                {confirming === "delete" ? "Yes, delete" : "Yes, reindex"}
              </button>
              <button type="button" className={styles.action} onClick={() => setConfirming(null)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </li>
  );
}

function SearchEngineStatus({ index }: { index: IndexStatus }) {
  if (index.state === "failed" && index.error) return <p className={styles.errorText}>{index.error}</p>;
  if (index.state !== "loading") return null;
  return <p className={styles.note}>Loading the search index. {formatDuration(index.elapsed_seconds)} elapsed.</p>;
}

interface SidebarProps {
  workspace: Workspace | null;
  unreachable: boolean;
  documents: DocumentsState;
  /** The saved chats, listed under the documents. */
  history: ReactNode;
  onNewChat: () => void;
}

export function Sidebar({ workspace, unreachable, documents, history, onNewChat }: SidebarProps) {
  const isEmpty = workspace?.documents.length === 0 && documents.uploads.length === 0;
  return (
    <div className={styles.sidebar}>
      <div className={styles.top}>
        <a className={styles.brand} href="/">
          <span className={styles.logo}>
            <LogoMark />
          </span>
          <span className={styles.product}>RAG Document Assistant</span>
        </a>

        <button type="button" className={styles.newChat} data-closes-menu onClick={onNewChat}>
          <NewChatIcon />
          New chat
        </button>
      </div>

      <div className={styles.chats}>{history}</div>

      <div className={styles.bottom}>
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.label}>Documents</h2>
            {workspace && <UploadButton compact disabled={unreachable} onUpload={(file) => void documents.upload(file)} />}
          </div>
          {unreachable && (
            <p className={styles.errorText}>{workspace ? "API unreachable. Showing the last known state." : "API unreachable."}</p>
          )}
          {documents.error && (
            <p className={styles.errorText} role="alert">
              {documents.error}
            </p>
          )}
          {workspace ? (
            <>
              <SearchEngineStatus index={workspace.index} />
              {isEmpty ? (
                <div className={styles.emptyDocuments}>
                  <p className={styles.emptyTitle}>No documents yet</p>
                  <p className={styles.note}>Upload a PDF to get started</p>
                </div>
              ) : (
                <ul className={styles.documents}>
                  {workspace.documents.map((document) => (
                    <DocumentItem
                      key={document.id}
                      document={document}
                      checked={documents.isChecked(document.id)}
                      pending={documents.pending[document.id]}
                      onToggle={() => documents.toggle(document.id)}
                      onDelete={() => void documents.remove(document.id)}
                      onReindex={() => void documents.reindex(document.id)}
                    />
                  ))}
                  {documents.uploads.map((name, position) => (
                    <li key={`${name}-${position}`} className={styles.document}>
                      <div className={styles.documentSelect}>
                        <span className={styles.checkbox}>
                          <input type="checkbox" disabled aria-label={`${name} isn't ready`} />
                        </span>
                        <span className={styles.documentName}>{name}</span>
                      </div>
                      <div className={styles.documentBody}>
                        <div className={`${styles.status} ${styles.processing}`}>Uploading…</div>
                        <span className={styles.progress} aria-hidden="true" />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            !unreachable && <p className={styles.note}>Connecting…</p>
          )}
        </section>
      </div>
    </div>
  );
}
