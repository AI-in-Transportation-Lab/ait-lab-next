import { siGooglescholar, siOrcid, siResearchgate, type SimpleIcon } from "simple-icons";

type BrandIconProps = { size?: number; "aria-hidden"?: "true" | boolean; className?: string };

/**
 * Official brand marks (Simple Icons, CC0) for services Phosphor does not cover.
 * Single color, inherits currentColor, sized like Phosphor icons so they sit in the same rows.
 */
function brandIcon(icon: SimpleIcon) {
  function BrandIcon({ size = 20, className, ...rest }: BrandIconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="currentColor"
        className={className}
        aria-hidden={rest["aria-hidden"] ?? true}
        focusable="false"
      >
        <path d={icon.path} />
      </svg>
    );
  }
  BrandIcon.displayName = `BrandIcon(${icon.title})`;
  return BrandIcon;
}

export const OrcidIcon = brandIcon(siOrcid);
export const ResearchGateIcon = brandIcon(siResearchgate);
export const GoogleScholarIcon = brandIcon(siGooglescholar);
