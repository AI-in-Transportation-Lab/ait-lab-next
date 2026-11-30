"use client";

import dynamic from "next/dynamic";

/*
 * The canvas parts of the heroes, loaded on the client after hydration. The server HTML holds the words,
 * so nothing waits for these chunks.
 */
export const DitherSceneLazy = dynamic(() => import("./dither-scene"), { ssr: false });
export const PointsSceneLazy = dynamic(() => import("./points-scene"), { ssr: false });
export const SurveySceneLazy = dynamic(() => import("./survey-scene"), { ssr: false });
export const TerrainSceneLazy = dynamic(() => import("./terrain-scene"), { ssr: false });
export const SpacetimeSceneLazy = dynamic(() => import("./spacetime-scene"), { ssr: false });
export const AsciiSceneLazy = dynamic(() => import("./ascii-scene"), { ssr: false });
