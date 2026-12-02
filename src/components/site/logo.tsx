// Server-safe. The mark is the letter A drawn as a road in perspective:
// two edges converge on the apex, the centerline dashes shrink as they
// recede, and the widest dash is the crossbar. One color, no gradients.
// Geometry sits on a 32 unit grid (half units at most) so it stays crisp
// at 16px and 32px.

/** Path data for the mark, 32 x 32 grid, visible area is x 3 to 29, y 4 to 28. */
export const MARK_PATH =
  "M14.5 4H17.5L29 28H23L16 10L9 28H3ZM13.361 20H18.639L19.806 23H12.194ZM15 25H17L17.4 28H14.6ZM15.4 16H16.6L16.8 18H15.2Z";

/** Square viewBox that crops the grid to the mark plus a small margin. */
export const MARK_VIEWBOX = "2 2 28 28";

export function LogoMark({
  className,
  title,
}: {
  className?: string;
  title?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={MARK_VIEWBOX}
      fill="currentColor"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      <path d={MARK_PATH} />
    </svg>
  );
}

export function Logo({
  className,
  showWordmark = true,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <span
      className={className}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "0.55rem",
        lineHeight: 1,
      }}
    >
      <LogoMark
        title={showWordmark ? undefined : "AIT Lab"}
        className="size-[1.5em] shrink-0"
      />
      {showWordmark ? (
        <span
          style={{
            fontFamily:
              "var(--font-display), 'Arial Narrow', ui-sans-serif, system-ui, sans-serif",
            fontWeight: 700,
            fontSize: "1.3em",
            letterSpacing: "0",
            whiteSpace: "nowrap",
            paddingTop: "0.04em",
          }}
        >
          AIT Lab
        </span>
      ) : null}
    </span>
  );
}
