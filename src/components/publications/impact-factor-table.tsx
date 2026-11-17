import { CaretDown } from "@phosphor-icons/react/dist/ssr";
import type { ImpactFactor } from "@/lib/data/impact-factors";

/** Journal impact factors in a collapsible panel. The rows are in the HTML while it is closed. */
export function ImpactFactorTable({ factors }: { factors: ImpactFactor[] }) {
  const rows = [...factors].sort((a, b) => b.impactFactor - a.impactFactor || a.journal.localeCompare(b.journal));
  return (
    <details className="group rounded border border-line bg-surface">
      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded px-5 py-3 text-ink transition-colors duration-150 ease-road hover:bg-raised sm:px-8 [&::-webkit-details-marker]:hidden">
        <h2 className="type-h3">Journal impact factors</h2>
        <span className="inline-flex shrink-0 items-center gap-2 text-small font-medium text-ink-2">
          <span className="group-open:hidden">Show {rows.length} journals</span>
          <span className="hidden group-open:inline">Hide</span>
          <CaretDown size={18} weight="bold" aria-hidden="true" className="transition-transform duration-150 ease-road group-open:rotate-180" />
        </span>
      </summary>
      <div className="border-t border-line px-5 pb-6 pt-5 sm:px-8">
        <p className="max-w-[62ch] text-small text-ink-2">
          The journals we publish in, highest impact factor first.
        </p>
        <div className="mt-5 max-h-[32rem] overflow-auto rounded border border-line bg-bg">
          <table className="w-full sm:min-w-[28rem] border-collapse text-left text-small">
            <caption className="sr-only">Journal impact factors</caption>
            <thead className="sticky top-0 bg-raised">
              <tr className="border-b border-line-strong">
                <th scope="col" className="px-4 py-3 font-semibold text-ink">Journal</th>
                <th scope="col" className="hidden px-4 py-3 font-semibold text-ink sm:table-cell">Abbreviation</th>
                <th scope="col" className="px-4 py-3 text-right font-semibold text-ink">Impact factor</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((f) => (
                <tr key={f.journal} className="border-b border-line transition-colors duration-150 ease-road last:border-b-0 hover:bg-surface">
                  <th scope="row" className="px-4 py-3 font-normal text-ink">{f.journal}</th>
                  <td className="hidden px-4 py-3 text-ink-2 sm:table-cell">{f.abbr}</td>
                  <td className="px-4 py-3 text-right font-mono tabular text-ink">{f.impactFactor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  );
}
