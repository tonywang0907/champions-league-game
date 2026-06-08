const KOFI_URL = "https://ko-fi.com/devtoeknee";
const X_URL = "https://x.com/TonyWang822";

function KofiIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M23.88 8.94c-.31-1.6-1.64-2.6-3.41-2.6H4.2c-1.5 0-2.7 1.2-2.7 2.7v5.1c0 3.42 2.78 6.2 6.2 6.2h5.46c3.04 0 5.6-2.2 6.1-5.13.06.01.13.01.2.01 1.9 0 3.44-1.54 3.44-3.44 0-1.1-.34-2.16-1.02-2.84zM13.16 18.1H7.7a4.06 4.06 0 0 1-4.06-4.06V8.94c0-.31.25-.56.56-.56h12.46c.31 0 .56.25.56.56v5.1c0 2.24-1.82 4.06-4.06 4.06h-.56zm7.3-5.34c-.18.18-.42.3-.7.34V9.13c.85.06 1.36.62 1.36 1.5 0 .86-.27 1.55-.66 2.13z" />
      <path d="M11.7 16.2c.16.07.34.07.5 0 .47-.2 4.1-1.83 4.1-4.66 0-1.36-1.04-2.1-2.06-2.1-.66 0-1.2.3-1.5.62a.4.4 0 0 1-.58 0c-.3-.32-.84-.62-1.5-.62-1.02 0-2.06.74-2.06 2.1 0 2.83 3.63 4.46 4.1 4.66z" fill="#fff" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24h-6.66l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

/**
 * Ko-fi + X links. `compact` renders icon-only square buttons (for headers);
 * otherwise the full labelled buttons (for the landing hero).
 */
export function SocialLinks({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`home-social${compact ? " is-compact" : ""}`}>
      <a
        href={KOFI_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="social-btn social-kofi"
        aria-label="Support on Ko-fi"
        title="Support on Ko-fi"
      >
        <KofiIcon />
        <span>{compact ? "Support" : "Support on Ko-fi"}</span>
      </a>
      <a
        href={X_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="social-btn social-x"
        aria-label="Follow on X"
        title="Follow on X"
      >
        <XIcon />
        <span>Follow</span>
      </a>
    </div>
  );
}
