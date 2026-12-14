import { lazy, memo, Suspense, useState, type Ref } from "react";
import type { Turn } from "../state/conversation";
import { describeQueryError, ErrorState } from "./ErrorState";
import { CheckIcon, CopyIcon, LogoMark } from "./Icons";
import styles from "./ChatMessage.module.css";

// Markdown and math rendering aren't needed until the first answer arrives.
let answerBlock: Promise<typeof import("./AnswerBlock")> | null = null;
/** Starts downloading the answer renderer, so it's ready by the time the first tokens arrive. */
export function preloadAnswerBlock() {
  answerBlock ??= import("./AnswerBlock");
  return answerBlock;
}
const AnswerBlock = lazy(preloadAnswerBlock);

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={styles.tool}
      aria-label={copied ? "Copied" : "Copy answer"}
      title={copied ? "Copied" : "Copy"}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </button>
  );
}

interface ChatMessageProps {
  ref?: Ref<HTMLElement>;
  turn: Turn;
  busy: boolean;
  onRetry: (question: string) => void;
  onInspectSource: (turnId: number, rank: number) => void;
}

// Memoised: while an answer streams, only the turn receiving tokens re-renders.
export const ChatMessage = memo(function ChatMessage({ ref, turn, busy, onRetry, onInspectSource }: ChatMessageProps) {
  const notFound = turn.outcome === "not_found";
  const hasSources = turn.sources !== null && turn.sources.length > 0;
  const spansDocuments = new Set(turn.sources?.map((source) => source.document_id)).size > 1;
  const waiting = busy && !turn.answer;

  return (
    <article ref={ref} className={styles.turn}>
      <div className={styles.user}>
        <h2 className={styles.question}>{turn.question}</h2>
      </div>

      <div className={styles.assistant}>
        <span className={styles.avatar} aria-hidden="true">
          <LogoMark />
        </span>
        <div className={styles.body}>
          {waiting && (
            <p className={styles.thinking}>{turn.stage === "retrieving" ? "Searching your documents…" : "Writing the answer…"}</p>
          )}

          {notFound ? (
            <div className={styles.notFound}>
              <p className={styles.notFoundTitle}>
                {turn.documentCount > 1 ? "Not found in the selected documents" : "Not found in this document"}
              </p>
              <p>
                None of the {turn.sources?.length} closest passages answer this. You can open them to check, or try
                different wording.
              </p>
            </div>
          ) : (
            turn.answer && (
              <Suspense fallback={<p className={styles.plainAnswer}>{turn.answer}</p>}>
                <AnswerBlock text={turn.answer} streaming={busy} />
              </Suspense>
            )
          )}

          {turn.stage === "stopped" && (
            <p className={styles.stopped}>Stopped{turn.answer ? " before the answer finished." : "."}</p>
          )}

          {turn.error && (
            <div className={styles.error}>
              {turn.answer && <p className={styles.partial}>The answer above is incomplete.</p>}
              <ErrorState {...describeQueryError(turn.error)} onRetry={() => onRetry(turn.question)} />
            </div>
          )}

          {hasSources && (!busy || turn.answer) && (
            <div className={styles.sources}>
              <span className={styles.sourcesLabel}>{notFound ? "Closest passages" : "Sources"}</span>
              <ul className={styles.chips}>
                {turn.sources?.map((source) => (
                  <li key={source.rank}>
                    <button
                      type="button"
                      className={styles.chip}
                      title={source.document}
                      aria-label={`Inspect passage ${source.rank}${spansDocuments ? `, ${source.document}` : ""}${source.page ? `, page ${source.page}` : ""}`}
                      onClick={() => onInspectSource(turn.id, source.rank)}
                    >
                      <span className={styles.chipRank}>{source.rank}</span>
                      {spansDocuments && <span className={styles.chipDocument}>{source.document}</span>}
                      {source.page ? `p. ${source.page}` : "no page"}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {turn.stage === "complete" && turn.answer && !notFound && (
            <div className={styles.tools}>
              <CopyButton text={turn.answer} />
            </div>
          )}
        </div>
      </div>
    </article>
  );
});
