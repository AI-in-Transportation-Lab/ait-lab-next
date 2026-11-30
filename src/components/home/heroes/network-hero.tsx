import { getOngoingProjects, getProjects } from "@/lib/data/projects";
import { CanvasLayer, HeroCopy, HeroSection } from "./hero-frame";
import { NetworkSceneLazy } from "./lazy";

/** Home hero, road network: an abstract corridor map with traffic, junctions light up near the pointer. */
export function NetworkHero() {
  const total = getProjects().length;
  const ongoing = getOngoingProjects().length;
  return (
    <HeroSection>
      <CanvasLayer>
        <NetworkSceneLazy />
      </CanvasLayer>
      <div className="mx-auto flex min-h-[min(100svh,60rem)] w-full max-w-[1440px] items-center px-4 pt-[calc(65px+3rem)] pb-16 sm:px-6 lg:px-8 lg:pt-[65px]">
        <HeroCopy
          className="lg:max-w-[min(40rem,40%)]"
          after={
            <p className="meta">
              {total} funded projects, {ongoing} on the road now
            </p>
          }
        />
      </div>
    </HeroSection>
  );
}
