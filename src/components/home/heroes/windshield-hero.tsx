import { HeroCopy, HeroSection } from "./hero-frame";
import { WindshieldSceneLazy } from "./lazy";

/** Placeholder, replaced by the windshield hero. */
export function WindshieldHero() {
  return (
    <HeroSection>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <WindshieldSceneLazy />
      </div>
      <div className="mx-auto flex min-h-[min(100svh,60rem)] w-full max-w-[1440px] items-center px-4 pt-[calc(65px+3rem)] pb-16 sm:px-6 lg:px-8 lg:pt-[65px]">
        <HeroCopy />
      </div>
    </HeroSection>
  );
}
