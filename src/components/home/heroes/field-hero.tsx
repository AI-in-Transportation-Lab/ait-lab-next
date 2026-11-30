import { CanvasLayer, HeroCopy, HeroSection } from "./hero-frame";
import { FieldSceneLazy } from "./lazy";

/** Home hero, traffic lanes: stop-and-go waves form on a freeway; the pointer is a slow zone. */
export function FieldHero() {
  return (
    <HeroSection>
      <CanvasLayer>
        <FieldSceneLazy />
      </CanvasLayer>
      <div className="mx-auto flex min-h-[min(100svh,60rem)] w-full max-w-[1440px] items-center px-4 pt-[calc(65px+3rem)] pb-16 sm:px-6 lg:px-8 lg:pt-[65px]">
        <HeroCopy className="lg:max-w-[min(40rem,40%)]" />
      </div>
    </HeroSection>
  );
}
