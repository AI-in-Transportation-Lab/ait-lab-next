import { ArrowUpRight, PlayCircle } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Figure } from "@/components/ui/figure";
import { Reveal } from "@/components/ui/reveal";
import { cn } from "@/lib/cn";
import type { Course } from "@/lib/data/courses";

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-line py-4 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6">
      <dt className="meta pt-0.5">{label}</dt>
      <dd className="min-w-0 text-body text-ink [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** Yellow warning-sign badge for the course code: a 14px radius with an inset dark border, like the guide sign. */
function CodeBadge({ code }: { code: string }) {
  return (
    <p
      className={cn(
        "relative inline-flex self-start rounded-sign bg-paint px-8 py-4 font-display text-[clamp(2.25rem,1.6rem+2.8vw,4rem)] font-bold leading-none text-on-paint",
        "before:pointer-events-none before:absolute before:inset-1.5 before:rounded-[9px] before:border-2 before:border-on-paint before:content-['']",
      )}
    >
      <span className="sr-only">Course code </span>
      <span className="whitespace-nowrap">{code}</span>
    </p>
  );
}

/** One course as a large feature. Image and text swap sides with each course. */
export function CourseEntry({ course, index, priority }: { course: Course; index: number; priority?: boolean }) {
  const hasSize = Boolean(course.imageWidth && course.imageHeight);
  const flip = index % 2 === 1;
  return (
    <article
      id={course.slug}
      aria-labelledby={`course-${course.slug}`}
      className="grid scroll-mt-20 gap-x-12 gap-y-8 border-t border-line py-12 first:border-t-0 first:pt-0 last:pb-0 md:py-16 md:first:pt-0 md:last:pb-0 lg:grid-cols-12 lg:items-center"
    >
      <Reveal className={cn("lg:col-span-6", flip && "lg:order-2")}>
        {hasSize ? (
          <Figure
            src={course.image}
            width={course.imageWidth}
            height={course.imageHeight}
            alt={`Cover illustration for ${course.title}`}
            sizes="(min-width: 1440px) 660px, (min-width: 1024px) 46vw, 100vw"
            priority={priority}
            className="aspect-[5/4] overflow-hidden rounded"
            imageClassName="h-full! w-full object-cover"
          />
        ) : (
          <div className="aspect-[5/4] rounded border border-line bg-surface" aria-hidden="true" />
        )}
      </Reveal>
      <Reveal delay={0.08} className={cn("flex min-w-0 flex-col lg:col-span-6", flip && "lg:order-1")}>
        {course.code ? <CodeBadge code={course.code} /> : null}
        <p className="mt-6 meta">{course.level}</p>
        <h2 id={`course-${course.slug}`} className="mt-2 type-h2 text-ink [text-wrap:balance]">
          {course.name}
        </h2>
        <p className="mt-5 max-w-[62ch] text-body text-ink-2">{course.description}</p>
        <dl className="mt-8 border-b border-line">
          {course.schedule ? <Fact label="Schedule">{course.schedule}</Fact> : null}
          {course.terms.length ? <Fact label="Terms taught">{course.terms.join(", ")}</Fact> : null}
          {course.prerequisite ? (
            <Fact label="Prerequisite">
              {course.prerequisite.courseTitle}, minimum grade {course.prerequisite.grade}
            </Fact>
          ) : null}
        </dl>
        {course.lectures.length || course.courseSite ? (
          <ul className="mt-6 flex flex-wrap gap-3" aria-label={`Material for ${course.title}`}>
            {course.lectures.map((l) => (
              <li key={l.url}>
                <Button
                  href={l.url}
                  variant="secondary"
                  iconStart={<PlayCircle size={20} aria-hidden="true" />}
                  aria-label={`${l.label}, ${course.title}`}
                >
                  {l.label}
                </Button>
              </li>
            ))}
            {course.courseSite ? (
              <li>
                <Button
                  href={course.courseSite.url}
                  iconEnd={<ArrowUpRight size={18} weight="bold" aria-hidden="true" />}
                  aria-label={`${course.courseSite.label}, ${course.title}`}
                >
                  {course.courseSite.label}
                </Button>
              </li>
            ) : null}
          </ul>
        ) : null}
      </Reveal>
    </article>
  );
}
