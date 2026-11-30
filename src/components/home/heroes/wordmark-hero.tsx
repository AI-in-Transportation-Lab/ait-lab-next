import { HeroCopy, HeroSection } from "./hero-frame";
import { WordmarkSceneLazy } from "./lazy";

/** Placeholder, replaced by the wordmark hero. */
export function WordmarkHero() {
  return (
    <HeroSection>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <WordmarkSceneLazy />
      </div>
      <div className="mx-auto flex min-h-[min(100svh,60rem)] w-full max-w-[1440px] items-center px-4 pt-[calc(65px+3rem)] pb-16 sm:px-6 lg:px-8 lg:pt-[65px]">
        <HeroCopy />
      </div>
    </HeroSection>
  );
}
