import { FadeImage } from "@/components/ui/fade-image";
import { getImageMeta } from "@/lib/data/images";
import { cn } from "@/lib/cn";

type FigureProps = {
  /** Path under /public, for example "/images/theses/cover.webp". */
  src: string;
  /** Required. Describe what the image shows. Use "" only for purely decorative images. */
  alt: string;
  caption?: string;
  /** Pass both to skip the size lookup, for example for remote images. */
  width?: number;
  height?: number;
  /** next/image sizes attribute. Default fits a content column. */
  sizes?: string;
  priority?: boolean;
  className?: string;
  imageClassName?: string;
};

/**
 * Image with reserved space and an optional caption. Reads real pixel size through
 * getImageSize(src) so there is no layout shift. Server component.
 */
export function Figure({
  src,
  alt,
  caption,
  width,
  height,
  sizes = "(min-width: 1024px) 40vw, 100vw",
  priority,
  className,
  imageClassName,
}: FigureProps) {
  const meta = getImageMeta(src);
  const w = width && height ? width : meta?.width;
  const h = width && height ? height : meta?.height;
  if (!w || !h) {
    throw new Error(`Figure: no size for ${src}. Pass width and height.`);
  }
  return (
    <figure className={cn("m-0", className)}>
      <div className={cn("h-full overflow-hidden rounded", !meta?.color && "bg-surface")} style={meta?.color ? { backgroundColor: meta.color } : undefined}>
        <FadeImage
          src={src}
          alt={alt}
          width={w}
          height={h}
          sizes={sizes}
          priority={priority}
          className={cn("h-auto w-full rounded border border-line", imageClassName)}
        />
      </div>
      {caption ? <figcaption className="mt-3 meta">{caption}</figcaption> : null}
    </figure>
  );
}
