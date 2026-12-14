import type { ReactNode } from "react";

function Icon({ children, size = 16 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const MenuIcon = () => (
  <Icon>
    <path d="M2.5 4h11M2.5 8h11M2.5 12h11" />
  </Icon>
);

export const CloseIcon = () => (
  <Icon>
    <path d="m4 4 8 8M12 4l-8 8" />
  </Icon>
);

export const SendIcon = () => (
  <Icon>
    <path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" />
  </Icon>
);

export const StopIcon = () => (
  <Icon>
    <rect x="4" y="4" width="8" height="8" rx="1.5" fill="currentColor" stroke="none" />
  </Icon>
);

export const PlusIcon = () => (
  <Icon>
    <path d="M8 3v10M3 8h10" />
  </Icon>
);

export const CheckIcon = () => (
  <Icon>
    <path d="m3.5 8.5 3 3 6-7" />
  </Icon>
);

export const LogoMark = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
    <circle cx="5" cy="5" r="3.2" fill="currentColor" />
    <circle cx="13" cy="5" r="3.2" fill="currentColor" />
    <circle cx="5" cy="13" r="3.2" fill="currentColor" />
    <circle cx="13" cy="13" r="3.2" fill="currentColor" opacity="0.45" />
  </svg>
);

/* Larger glyphs for the landing page's feature cards. */
export const DocumentGlyph = () => (
  <Icon size={20}>
    <path d="M4.5 1.75h4.75L12 4.5v9.75H4.5z" />
    <path d="M9 1.75V4.75h3M6.5 8h3.5M6.5 10.5h3.5" />
  </Icon>
);

export const SparkGlyph = () => (
  <Icon size={20}>
    <path d="M8 1.75 9.4 6.6l4.85 1.4L9.4 9.4 8 14.25 6.6 9.4 1.75 8 6.6 6.6z" />
  </Icon>
);

export const QuoteGlyph = () => (
  <Icon size={20}>
    <path d="M3 9.5c0-3 1.25-4.75 3.5-5.5M9.5 9.5c0-3 1.25-4.75 3.5-5.5" />
    <circle cx="4.75" cy="10.75" r="1.75" />
    <circle cx="11.25" cy="10.75" r="1.75" />
  </Icon>
);

export const LayersGlyph = () => (
  <Icon size={20}>
    <path d="M8 2 14 5.25 8 8.5 2 5.25z" />
    <path d="m2 8.25 6 3.25 6-3.25M2 11 8 14.25 14 11" />
  </Icon>
);

export const NewChatIcon = () => (
  <Icon>
    <path d="M13.5 8.5v4a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 12.5V4A1.5 1.5 0 0 1 4 2.5h4" />
    <path d="M11.75 2.25a1.25 1.25 0 0 1 1.77 1.77L8.25 9.25l-2.5.75.75-2.5z" />
  </Icon>
);

export const CopyIcon = () => (
  <Icon>
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
    <path d="M10.5 3.5V3A1.5 1.5 0 0 0 9 1.5H4A1.5 1.5 0 0 0 2.5 3v5A1.5 1.5 0 0 0 4 9.5h.5" />
  </Icon>
);

export const FileIcon = () => (
  <Icon>
    <path d="M4 1.75h5L12 4.75v9.5H4z" />
    <path d="M8.75 1.75v3.25H12" />
  </Icon>
);

export const ArrowRightIcon = () => (
  <Icon>
    <path d="M3 8h10M9 4l4 4-4 4" />
  </Icon>
);

export const MoreIcon = () => (
  <Icon>
    <circle cx="3.5" cy="8" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="8" cy="8" r="0.9" fill="currentColor" stroke="none" />
    <circle cx="12.5" cy="8" r="0.9" fill="currentColor" stroke="none" />
  </Icon>
);

export const PinIcon = () => (
  <Icon>
    <path d="M6 2.5h4M6.75 2.5v3.75L4.5 9h7L9.25 6.25V2.5M8 9v4.5" />
  </Icon>
);

export const RenameIcon = () => (
  <Icon>
    <path d="M10.75 2.75a1.4 1.4 0 0 1 2 2L5.5 12 2.75 13.25 4 10.5z" />
  </Icon>
);

export const TrashIcon = () => (
  <Icon>
    <path d="M2.75 4.25h10.5M6.25 4.25V2.75h3.5v1.5M4 4.25l.6 9h6.8l.6-9" />
  </Icon>
);
