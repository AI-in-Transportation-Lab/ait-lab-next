import type { Metadata } from "next";
import { Suspense } from "react";
import { FilePdf } from "@phosphor-icons/react/dist/ssr";
import { FilterBar } from "@/components/ui/filter-bar";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { BigStat } from "@/components/ui/big-stat";
import { ScheduleList } from "@/components/trbam/schedule-list";
import { ScheduleView, countLabel, scheduleFilters } from "@/components/trbam/schedule-view";
import { publicFileSize } from "@/components/theses/file-size";
import { getTrbamDays } from "@/lib/data/trbam";
import { buildMetadata } from "@/lib/seo/metadata";
import { breadcrumbList } from "@/lib/seo/jsonld";
import { absoluteUrl } from "@/lib/seo/site";

export const metadata: Metadata = buildMetadata({
  title: "TRBAM 2026 presentation schedule",
  description:
    "The 49 papers from the AIT Lab and its co-authors at the Transportation Research Board Annual Meeting 2026 in Washington, D.C., by day, with time, session and location.",
  path: "/trbam2026",
});

const SCHEDULE_PDF = "/trbam2026schedule.pdf";

export default function Trbam2026Page() {
  const days = getTrbamDays();
  const total = days.reduce((n, d) => n + d.papers.length, 0);
  const pdfSize = publicFileSize(SCHEDULE_PDF);

  return (
    <>
      <JsonLd
        data={[
          breadcrumbList([{ name: "TRBAM 2026", path: "/trbam2026" }]),
          {
            "@context": "https://schema.org",
            "@type": "Event",
            name: "Transportation Research Board Annual Meeting 2026",
            startDate: "2026-01-11",
            endDate: "2026-01-15",
            eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
            location: {
              "@type": "Place",
              name: "Walter E. Washington Convention Center",
              address: "Washington, D.C.",
            },
            url: absoluteUrl("/trbam2026"),
          },
        ]}
      />
      <PageHeader
        title="TRBAM 2026"
        intro="Transportation Research Board Annual Meeting, January 11 to 15, 2026, at the Walter E. Washington Convention Center in Washington, D.C. All times are Eastern Time."
        meta={<BigStat size="md" value={total} label="papers accepted for presentation" source="schedule below" />}
        actions={
          <Button
            href={SCHEDULE_PDF}
            iconStart={<FilePdf size={20} weight="bold" aria-hidden="true" />}
          >
            Presentation schedule (PDF{pdfSize ? `, ${pdfSize}` : ""})
          </Button>
        }
      />
      <Section spacing="page">
        <Container>
          <Suspense
            fallback={
              <>
                <FilterBar className="mb-6" {...scheduleFilters(days)} summary={countLabel(days.flatMap((d) => d.papers))} />
                <ScheduleView days={days} clearHref="/trbam2026" />
              </>
            }
          >
            <ScheduleList days={days} clearHref="/trbam2026" />
          </Suspense>
        </Container>
      </Section>
    </>
  );
}
