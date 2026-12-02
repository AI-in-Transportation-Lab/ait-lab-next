import { BigStat } from "@/components/ui/big-stat";
import type { Alumnus, AlumniGroup } from "@/lib/data/team";

/** One column template for every group so name, degree, field, institution and years line up. */
const cols =
  "md:grid md:grid-cols-[minmax(0,2.4fr)_minmax(0,0.9fr)_minmax(0,2.2fr)_minmax(0,1.8fr)_6rem] md:gap-x-6";

const head = "py-3 text-left font-mono text-meta font-normal text-ink-3";

function Row({ a }: { a: Alumnus }) {
  return (
    <div
      role="row"
      className={`${cols} border-b border-line px-0 py-4 transition-colors duration-150 ease-road hover:bg-raised md:items-baseline md:px-3 md:py-3.5`}
    >
      <div role="rowheader" className="min-w-0 break-words font-display text-[1.375rem] font-semibold leading-tight text-ink md:text-[1.25rem]">
        {a.name}
      </div>
      <div role="cell" className="mt-1 min-w-0 break-words text-small text-ink-2 md:mt-0">
        <span className="md:hidden">{[a.degree, a.field].filter(Boolean).join(", ")}</span>
        <span className="max-md:hidden">{a.degree}</span>
      </div>
      <div role="cell" className="min-w-0 break-words text-small text-ink-2 max-md:hidden">
        {a.field}
      </div>
      <div role="cell" className={`min-w-0 break-words text-small text-ink-2 ${a.institution ? "" : "max-md:hidden"}`}>
        {a.institution}
      </div>
      <div role="cell" className="mt-1 font-mono text-meta tabular text-ink-3 md:mt-0 md:text-right">
        {a.years}
      </div>
    </div>
  );
}

/**
 * Alumni directory grouped by degree. Each group opens with a big count. Rows share one column
 * template at md and up, and stack on phones. Empty fields stay empty so columns keep their place.
 */
export function AlumniList({ groups }: { groups: AlumniGroup[] }) {
  return (
    <div className="space-y-16">
      {groups.map((g) => {
        const id = `alumni-${g.degree.toLowerCase().replace(/[^a-z]+/g, "-").replace(/-$/, "")}`;
        return (
          <div key={g.degree}>
            <h3 id={id} className="sr-only">
              {g.degree} alumni
            </h3>
            <BigStat size="md" value={g.alumni.length} label={`${g.degree} alumni`} />
            <div role="table" aria-labelledby={id} className="mt-6 border-t-2 border-line-strong">
              <div role="rowgroup" className="max-md:sr-only">
                <div role="row" className={`${cols} border-b border-line px-3`}>
                  <div role="columnheader" className={head}>Name</div>
                  <div role="columnheader" className={head}>Degree</div>
                  <div role="columnheader" className={head}>Field</div>
                  <div role="columnheader" className={head}>Institution</div>
                  <div role="columnheader" className={`${head} text-right`}>Years</div>
                </div>
              </div>
              <div role="rowgroup">
                {g.alumni.map((a) => (
                  <Row key={`${a.name}-${a.years}`} a={a} />
                ))}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
