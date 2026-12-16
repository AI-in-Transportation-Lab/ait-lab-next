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
  title: "TRBAM 2027 presentation schedule",
  description:
    "The 73 papers and posters from the AIT Lab and its co-authors at the 106th Transportation Research Board Annual Meeting, January 10 to 14, 2027, in Washington, D.C., plus a committee talk on NCHRP Synthesis 671, by day, with time, session and room.",
  path: "/trbam2027",
});

const SCHEDULE_PDF = "/trbam2027schedule.pdf";

export default function Trbam2027Page() {
  const days = getTrbamDays(2027);
  const all = days.flatMap((d) => d.papers);
  const total = all.filter((p) => p.sessionKind !== "meeting").length;
  const lectern = all.filter((p) => p.sessionKind === "lectern").length;
  const talks = all.filter((p) => p.sessionKind === "meeting").length;
  const pdfSize = publicFileSize(SCHEDULE_PDF);

  return (
    <>
      <JsonLd
        data={[
          breadcrumbList([{ name: "TRBAM 2027", path: "/trbam2027" }]),
          {
            "@context": "https://schema.org",
            "@type": "Event",
            name: "Transportation Research Board Annual Meeting 2027",
            startDate: "2027-01-10",
            endDate: "2027-01-14",
            eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
            location: {
              "@type": "Place",
              name: "Walter E. Washington Convention Center",
              address: "Washington, D.C.",
            },
            url: absoluteUrl("/trbam2027"),
          },
        ]}
      />
      <PageHeader
        title="TRBAM 2027"
        intro="The 106th Transportation Research Board Annual Meeting, January 10 to 14, 2027, at the Walter E. Washington Convention Center in Washington, D.C. Posters are in Hall A; lectern sessions list their room. All times are Eastern Time."
        meta={<BigStat size="md" value={total} label="papers accepted for presentation" source={`${total - lectern} posters, ${lectern} lectern${talks ? `, plus ${talks} committee ${talks === 1 ? "talk" : "talks"}` : ""}`} />}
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
                <ScheduleView days={days} clearHref="/trbam2027" />
              </>
            }
          >
            <ScheduleList days={days} clearHref="/trbam2027" />
          </Suspense>
        </Container>
      </Section>
    </>
  );
}
