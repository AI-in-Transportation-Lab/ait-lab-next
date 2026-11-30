import { NewsSection } from "./news-section";
import { OngoingSection } from "./ongoing-section";
import { PeopleSection } from "./people-section";
import { ThrustsSection } from "./thrusts-section";

/** Everything on the home page below the hero. */
export function HomeSections() {
  return (
    <>
      <ThrustsSection />
      <OngoingSection />
      <NewsSection />
      <PeopleSection />
    </>
  );
}
