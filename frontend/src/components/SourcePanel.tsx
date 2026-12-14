import { useEffect, useRef } from "react";
import type { Source } from "../api/types";
import type { Turn } from "../state/conversation";
import { formatExcerpt } from "./formatExcerpt";
import { CloseIcon } from "./Icons";
import styles from "./SourcePanel.module.css";

export interface SourceFocus {
  turnId: number;
  rank: number;
}

function SourceCard({ source, focus }: { source: Source; focus: SourceFocus | null }) {
  const ref = useRef<HTMLLIElement>(null);

  // Each click creates a new focus object, so re-clicking a passage scrolls to it again.
  useEffect(() => {
    if (focus) {
      ref.current?.scrollIntoView({ block: "nearest" });
      ref.current?.focus({ preventScroll: true });
    }
  }, [focus]);

  return (
    <li ref={ref} tabIndex={-1} className={`${styles.card} ${focus ? styles.focused : ""}`}>
      <div className={styles.cardHeader}>
        <span className={styles.rank}>{source.rank}</span>
        <span className={styles.origin}>
          {source.document}
          {source.page ? `, p. ${source.page}` : ""}
        </span>
      </div>
      <p className={styles.excerpt}>{formatExcerpt(source.text)}</p>
    </li>
  );
}

interface SourcePanelProps {
  turn: Turn | null;
  focus: SourceFocus | null;
  onClose: () => void;
}

export function SourcePanel({ turn, focus, onClose }: SourcePanelProps) {
  const sources = turn?.sources ?? null;

  return (
    <div className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Sources</h2>
        <button type="button" className={styles.close} aria-label="Close sources" onClick={onClose}>
          <CloseIcon />
        </button>
      </header>

      <div className={styles.body}>
        {(!turn || !sources) && <p className={styles.placeholder}>The passages behind an answer appear here.</p>}
        {turn && sources && (
          <>
            <p className={styles.forQuestion}>{turn.question}</p>
            <ol className={styles.list}>
              {sources.map((source) => (
                <SourceCard
                  key={source.rank}
                  source={source}
                  focus={focus?.turnId === turn.id && focus.rank === source.rank ? focus : null}
                />
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}
