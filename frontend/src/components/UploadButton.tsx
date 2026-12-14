import type { ChangeEvent } from "react";
import { PlusIcon } from "./Icons";
import styles from "./UploadButton.module.css";

interface UploadButtonProps {
  disabled?: boolean;
  /** The smaller form used in the sidebar header. */
  compact?: boolean;
  onUpload: (file: File) => void;
}

export function UploadButton({ disabled = false, compact = false, onUpload }: UploadButtonProps) {
  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Cleared so that choosing the same file again still fires a change.
    event.target.value = "";
    if (file) onUpload(file);
  }

  return (
    <label className={`${styles.button} ${compact ? styles.compact : ""} ${disabled ? styles.disabled : ""}`}>
      <input
        type="file"
        className="sr-only"
        accept="application/pdf,.pdf"
        disabled={disabled}
        onChange={handleChange}
      />
      <PlusIcon />
      Upload PDF
    </label>
  );
}
