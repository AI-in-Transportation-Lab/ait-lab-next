import { CanvasLayer, HeroCopy, HeroSection } from "./hero-frame";
import { NeuralSceneLazy } from "./lazy";

/**
 * Home hero, neural network. The words sit left; to the right a small network carries signals from roadway
 * inputs (speed, weather, lighting, geometry, volume) to an output marked crash risk. The pointer charges
 * the nodes near it.
 */
export function NeuralHero() {
  return (
    <HeroSection>
      <CanvasLayer>
        <NeuralSceneLazy />
      </CanvasLayer>
      <div className="mx-auto flex min-h-[min(100svh,60rem)] w-full max-w-[1440px] items-center px-4 pt-[calc(65px+3rem)] pb-16 sm:px-6 lg:px-8 lg:pt-[65px]">
        <HeroCopy className="lg:max-w-[min(40rem,40%)]" />
      </div>
    </HeroSection>
  );
}
