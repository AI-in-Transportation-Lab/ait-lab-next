import type { FilterBar } from "@/components/ui/filter-bar";
import type { TimelineEntry } from "./timeline-view";

type Props = Parameters<typeof FilterBar>[0];

export type Category = "funding" | "publication" | "other";

export const categoryOf = (item: TimelineEntry): Category =>
  item.category === "funding" || item.category === "publication" ? item.category : "other";

/** FilterBar props shared by the client list and the server fallback, so nothing shifts. */
export function newsFilters(items: TimelineEntry[]): Pick<Props, "search" | "groups"> {
  const n = (c: Category) => items.filter((i) => categoryOf(i) === c).length;
  return {
    search: { key: "q", label: "Search news", placeholder: "Title or description" },
    groups: [
      {
        key: "category",
        label: "Category",
        allLabel: "All",
        options: [
          { value: "funding", label: "Funding", count: n("funding") },
          { value: "publication", label: "Publications", count: n("publication") },
          { value: "other", label: "Other", count: n("other") },
        ],
      },
    ],
  };
}
