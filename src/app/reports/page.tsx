import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { cn } from "@/lib/cn";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { getAnnualReports, getEventSchedules } from "@/lib/data/resources";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildMetadata({
  title: "Annual reports and conference schedules",
  description:
    "Every annual report of the AIT Lab at Texas State University, and the schedule of our presentations at each conference.",
  path: "/reports",
});

const rowClass =
  "group/row flex min-h-20 items-center justify-between gap-6 rounded border-b border-line px-0 py-4 transition-colors duration-150 ease-road hover:bg-surface md:px-3 " +
  "focus-visible:[outline-offset:-2px] focus-visible:shadow-[inset_0_0_0_4px_var(--paint)]";

export default function ReportsPage() {
  const reports = getAnnualReports();
  const schedules = getEventSchedules();

  return (
    <>
      <JsonLd data={breadcrumbList([{ name: "Reports and events", path: "/reports" }])} />
      <PageHeader title="Reports and events" />

      <Section spacing="page" labelledBy="reports-h2">
        <Container>
          <div className="grid gap-x-12 gap-y-6 lg:grid-cols-12">
            <h2 id="reports-h2" className="type-h2 text-ink lg:col-span-4">
              Annual reports
            </h2>
            <ul className="border-t-2 border-line-strong lg:col-span-8">
              {reports.map((r) => (
                <li key={r.year}>
                  <a href={r.href} className={rowClass}>
                    <span className="min-w-0">
                      <span className="block type-h2-md text-ink">
                        <span className="sr-only">Annual report </span>
                        {r.year}
                      </span>
                      <span className="block meta">PDF{r.sizeLabel ? `, ${r.sizeLabel}` : ""}</span>
                    </span>
                    <DownloadSimple
                      size={28}
                      weight="bold"
                      aria-hidden="true"
                      className="shrink-0 text-ink transition-transform duration-150 ease-road group-hover/row:translate-y-0.5 motion-reduce:transition-none"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </Section>

      <Section spacing="page" tone="surface" id="schedules" labelledBy="schedules-h2">
        <Container>
          <div className="grid gap-x-12 gap-y-6 lg:grid-cols-12">
            <h2 id="schedules-h2" className="type-h2 text-ink lg:col-span-4">
              Conference schedules
            </h2>
            <ul className="border-t-2 border-line-strong lg:col-span-8">
              {schedules.map((s) => (
                <li key={s.href}>
                  <Link href={s.href} className={cn(rowClass, "hover:bg-raised")}>
                    <span className="min-w-0">
                      <span className="block type-h2-md text-ink">{s.shortName}</span>
                      <span className="block text-body text-ink-2">{s.name}</span>
                    </span>
                    <ArrowRight
                      size={28}
                      weight="bold"
                      aria-hidden="true"
                      className="shrink-0 text-ink transition-transform duration-150 ease-road group-hover/row:translate-x-0.5 motion-reduce:transition-none"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </Section>
    </>
  );
}
