import type { ReactNode } from "react";
import type { SuggestedQuestion, Workspace } from "../api/types";
import type { DocumentsState } from "../state/useDocuments";
import { ErrorState } from "./ErrorState";
import { LogoMark } from "./Icons";
import { UploadButton } from "./UploadButton";
import styles from "./EmptyState.module.css";

function Greeting({ heading, status = false, children }: { heading: string; status?: boolean; children?: ReactNode }) {
  return (
    <div className={styles.empty} role={status ? "status" : undefined}>
      <span className={styles.mark} aria-hidden="true">
        <LogoMark />
      </span>
      <h2 className={styles.heading}>{heading}</h2>
      {children}
    </div>
  );
}

interface EmptyStateProps {
  workspace: Workspace | null;
  unreachable: boolean;
  ready: boolean;
  documents: DocumentsState;
  onAsk: (question: string) => void;
}

export function EmptyState({ workspace, unreachable, ready, documents, onAsk }: EmptyStateProps) {
  if (unreachable) {
    return (
      <div className={styles.plain}>
        {import.meta.env.DEV ? (
          <ErrorState
            title="Can't reach the API"
            message="It can take a moment to start. If it isn't running, start it from the project root. This page reconnects automatically."
            command="uvicorn api:app --port 8000 --app-dir backend"
          />
        ) : (
          <ErrorState title="Can't reach the API" message="It can take a moment to start. This page reconnects automatically." />
        )}
      </div>
    );
  }

  if (workspace?.index.state === "failed") {
    return (
      <div className={styles.plain}>
        <ErrorState title="The index couldn't be opened" message={workspace.index.error ?? "Check the API logs."} />
      </div>
    );
  }

  // The first response normally arrives immediately; the input shows "Connecting" meanwhile.
  if (!workspace) return null;

  const uploadError = documents.error && (
    <p className={styles.uploadError} role="alert">
      {documents.error}
    </p>
  );

  const [uploading] = documents.uploads;
  if (uploading) {
    return (
      <Greeting status heading={`Uploading ${uploading}…`}>
        <p className={styles.lede}>You can ask questions once it has been indexed.</p>
        <span className={styles.progress} aria-hidden="true" />
      </Greeting>
    );
  }

  if (workspace.documents.length === 0) {
    return (
      <Greeting heading="No documents yet">
        <p className={styles.lede}>Upload a PDF to get started</p>
        <div className={styles.action}>
          <UploadButton onUpload={(file) => void documents.upload(file)} />
        </div>
        {uploadError}
      </Greeting>
    );
  }

  const { selected, blocking } = documents;
  if (blocking?.status === "failed") {
    return (
      <Greeting heading={`${blocking.name} couldn't be indexed`}>
        <p className={styles.lede}>{blocking.error ?? "Try indexing it again, or upload a different PDF."}</p>
        <div className={styles.action}>
          <UploadButton onUpload={(file) => void documents.upload(file)} />
        </div>
        {uploadError}
      </Greeting>
    );
  }

  if (blocking) {
    return (
      <Greeting
        status
        heading={blocking.status === "uploaded" ? `Waiting to index ${blocking.name}` : `Indexing ${blocking.name}…`}
      >
        <p className={styles.lede}>You can ask questions as soon as it's ready. A long PDF can take several minutes.</p>
        <span className={styles.progress} aria-hidden="true" />
      </Greeting>
    );
  }

  if (selected.length === 0) {
    return (
      <Greeting heading="Select a document">
        <p className={styles.lede}>Check one or more documents in the sidebar. Only those are searched.</p>
      </Greeting>
    );
  }

  const seen = new Set<string>();
  const suggestions: SuggestedQuestion[] = selected
    .flatMap((document) => document.suggested_questions)
    .filter(({ question }) => !seen.has(question) && Boolean(seen.add(question)))
    .slice(0, 4);

  return (
    <Greeting heading={`Ask a question about ${selected.length === 1 ? selected[0]?.name : `${selected.length} documents`}`}>
      {workspace.index.state === "loading" && (
        <p className={styles.waiting} role="status">
          Loading the saved index. You can ask once it's ready.
        </p>
      )}

      {suggestions.length > 0 && (
        <div className={styles.suggestions}>
          <h3 className="sr-only">Try one</h3>
          <ul>
            {suggestions.map(({ question, note }) => (
              <li key={question}>
                <button type="button" className={styles.suggestion} disabled={!ready} onClick={() => onAsk(question)}>
                  <span className={styles.suggestionQuestion}>{question}</span>
                  {note && <span className={styles.suggestionNote}>{note}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Greeting>
  );
}
