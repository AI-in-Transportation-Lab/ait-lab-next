import { NewsSection } from "./news-section";
import { OngoingSection } from "./ongoing-section";
import { PeopleSection } from "./people-section";
import { ResearchSection } from "./research-section";
import { ThrustsSection } from "./thrusts-section";
import { TimelineSection } from "./timeline-section";
import { ToolsSection } from "./tools-section";

/** Everything on the home page below the hero. Shared by the home page and /hero-preview/[variant]. */
export function HomeSections() {
  return (
    <>
      <ThrustsSection />
      <OngoingSection />
      <TimelineSection />
      <ToolsSection />
      <ResearchSection />
      <PeopleSection />
      <NewsSection />
    </>
  );
}
