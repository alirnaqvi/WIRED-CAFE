export function WiredMark({
  size = "md",
  tag = true,
}: {
  size?: "xs" | "sm" | "md" | "lg";
  tag?: boolean;
}) {
  return (
    <div className={`wired-mark wired-mark-${size}`}>
      <p className="wired-word" aria-label="WIRED">
        <span>WIR</span>
        <span className="wired-e" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span>D</span>
      </p>
      {tag ? (
        <p className="wired-tag">
          <span />
          COFFEE & MORE
          <span />
        </p>
      ) : null}
    </div>
  );
}
