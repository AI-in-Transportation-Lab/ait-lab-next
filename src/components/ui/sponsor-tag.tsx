import { sponsorColor } from "@/lib/sponsor-colors";
import { cn } from "@/lib/cn";

type SponsorTagProps = {
  /** Display name, for example "TxDOT". Always shown as text. */
  name: string;
  /** Key for the color lookup. Defaults to the lowercase name. */
  colorKey?: string;
  className?: string;
};

/** Sponsor name with a small color swatch. The swatch never carries meaning alone. */
export function SponsorTag({ name, colorKey, className }: SponsorTagProps) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-2 text-small font-medium text-ink-2", className)}>
      <span
        aria-hidden="true"
        className="size-3 shrink-0 rounded-[2px]"
        style={{ backgroundColor: sponsorColor(colorKey ?? name) }}
      />
      <span>{name}</span>
    </span>
  );
}
