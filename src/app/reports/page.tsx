import type { Metadata } from "next";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { RowLink } from "@/components/ui/row-link";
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
                  <RowLink
                    href={r.href}
                    icon="download"
                    title={
                      <>
                        <span className="sr-only">Annual report </span>
                        {r.year}
                      </>
                    }
                    meta={<span className="meta">PDF{r.sizeLabel ? `, ${r.sizeLabel}` : ""}</span>}
                  />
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
                  <RowLink
                    href={s.href}
                    icon="right"
                    band="surface"
                    title={s.shortName}
                    meta={<span className="text-body text-ink-2">{s.name}</span>}
                  />
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </Section>
    </>
  );
}
