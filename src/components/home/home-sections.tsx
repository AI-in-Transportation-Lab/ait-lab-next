import { NewsSection } from "./news-section";
import { OngoingSection } from "./ongoing-section";
import { PeopleSection } from "./people-section";
import { ThrustsSection } from "./thrusts-section";
import { ToolsSection } from "./tools-section";

/** Everything on the home page below the hero. Shared by the home page and /hero-preview/[variant]. */
export function HomeSections() {
  return (
    <>
      <ThrustsSection />
      <OngoingSection />
      <ToolsSection />
      <NewsSection />
      <PeopleSection />
    </>
  );
}
