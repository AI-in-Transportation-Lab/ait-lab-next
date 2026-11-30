"use client";

import dynamic from "next/dynamic";

/*
 * The canvas parts of the heroes, loaded on the client after hydration. The server HTML holds the words,
 * so nothing waits for these chunks.
 */
export const MessageBoardLazy = dynamic(() => import("./message-board"), { ssr: false });
export const DitherSceneLazy = dynamic(() => import("./dither-scene"), { ssr: false });
export const PointsSceneLazy = dynamic(() => import("./points-scene"), { ssr: false });
export const WindshieldSceneLazy = dynamic(() => import("./windshield-scene"), { ssr: false });
export const NarrativeSceneLazy = dynamic(() => import("./narrative-scene"), { ssr: false });
export const WordmarkSceneLazy = dynamic(() => import("./wordmark-scene"), { ssr: false });
export const PlanSceneLazy = dynamic(() => import("./plan-scene"), { ssr: false });
