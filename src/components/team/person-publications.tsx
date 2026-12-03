"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { PaperGrid } from "@/components/publications/paper-card";
import type { PublicationRow } from "@/components/publications/filters";
import type { AuthorRole } from "@/lib/data/person-publications";

type Row = PublicationRow & { role: AuthorRole };
type Filter = "all" | AuthorRole;

const OPTIONS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "first", label: "First author" },
  { value: "co", label: "Co-author" },
];

/** Cards shown before "Show more", and how many each click adds. */
const PAGE = 12;

/** A member's papers as the publications page's cards, with an All / First author / Co-author switch. */
export function PersonPublications({ rows, name }: { rows: Row[]; name: string }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE);
  const count = (f: Filter) => (f === "all" ? rows.length : rows.filter((r) => r.role === f).length);
  const filtered = filter === "all" ? rows : rows.filter((r) => r.role === filter);
  const visible = filtered.slice(0, limit);
  return (
    <>
      <div role="group" aria-label={`Filter ${name}'s publications by authorship`} className="flex flex-wrap gap-2">
        {OPTIONS.map((o) => (
          <Chip
            key={o.value}
            pressed={filter === o.value}
            count={count(o.value)}
            disabled={count(o.value) === 0}
            onClick={() => {
              setFilter(o.value);
              setLimit(PAGE);
            }}
          >
            {o.label}
          </Chip>
        ))}
      </div>
      <div className="mt-8">
        <PaperGrid items={visible} label={`Publications by ${name}`} />
      </div>
      {filtered.length > visible.length ? (
        <div className="flex flex-wrap items-center gap-4 pt-6">
          <Button variant="secondary" onClick={() => setLimit(limit + PAGE)}>
            Show {Math.min(PAGE, filtered.length - visible.length)} more
          </Button>
          <p className="meta">
            Showing {visible.length} of {filtered.length}
          </p>
        </div>
      ) : null}
    </>
  );
}
