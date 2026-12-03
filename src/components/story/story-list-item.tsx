import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { stretchedRowLinkClass } from "@/components/ui/card";
import { storyStatus, type Story } from "@/lib/data/stories";
import { formatStoryDate } from "./story-utils";

export function storyImageAlt(story: Pick<Story, "title" | "featured_image_alt">): string {
  return story.featured_image_alt ?? `Main figure from the paper ${story.title}`;
}

/**
 * A story as an exit along the road: a dashed lane line runs down the list with a yellow post at each story,
 * the date beside the post, the topic in sign type, then the paper title, the one-line summary and the venue.
 * The topic name is the one link; its ::after stretches over the row.
 */
export function StoryRoadRow({ story }: { story: Story }) {
  const date = story.publication_date ? formatStoryDate(story.publication_date) : String(story.year);
  const status = storyStatus(story) === "published" ? "Published" : "Preprint";
  return (
    <li className="group relative grid grid-cols-[2rem_minmax(0,1fr)] gap-x-4 transition-colors duration-150 ease-road hover:bg-surface sm:grid-cols-[2.5rem_minmax(0,1fr)] sm:gap-x-6 md:grid-cols-[6.5rem_2.5rem_minmax(0,1fr)] lg:grid-cols-[7rem_2.5rem_minmax(0,1fr)]">
      <p className="hidden pt-10 text-right font-mono text-small tabular text-ink-2 md:block md:pt-12">{date}</p>

      <div aria-hidden="true" className="relative flex justify-center">
        <span className="centerline-vertical absolute inset-y-0" />
        <span className="relative mt-11 size-4 rounded-[3px] border-2 border-bg bg-paint transition-colors duration-150 ease-road group-hover:border-surface md:mt-13" />
      </div>

      <div className="min-w-0 border-b border-line py-8 pr-4 md:py-10 lg:pr-8">
        <p className="meta md:hidden">{date}</p>
        <h3 className="type-h2-md mt-2 text-ink md:mt-0">
          <Link href={`/story/${story.slug}`} className={stretchedRowLinkClass}>
            {story.short_title ?? story.title}
          </Link>
        </h3>
        {story.short_title ? <p className="mt-3 text-body font-medium text-ink">{story.title}</p> : null}
        {story.tldr ? <p className="mt-3 text-body text-ink-2">{story.tldr}</p> : null}
        <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-ink-2">
          <span className="font-medium text-ink">{status}</span>
          <span aria-hidden="true" className="text-ink-3">/</span>
          <span className="[overflow-wrap:anywhere]">{story.category}</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink sm:ml-auto">
            Read the story
            <ArrowRight
              size={16}
              weight="bold"
              aria-hidden="true"
              className="transition-transform duration-150 ease-road group-hover:translate-x-0.5"
            />
          </span>
        </p>
      </div>

    </li>
  );
}
