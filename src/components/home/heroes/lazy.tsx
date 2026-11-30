"use client";

import dynamic from "next/dynamic";

/*
 * The canvas parts of the heroes, loaded on the client after hydration. The server HTML holds the words,
 * so nothing waits for these chunks.
 */
export const NeuralSceneLazy = dynamic(() => import("./neural-scene"), { ssr: false });
export const NetworkSceneLazy = dynamic(() => import("./network-scene"), { ssr: false });
export const FieldSceneLazy = dynamic(() => import("./field-scene"), { ssr: false });
export const MessageBoardLazy = dynamic(() => import("./message-board"), { ssr: false });
export const DitherSceneLazy = dynamic(() => import("./dither-scene"), { ssr: false });
export const PointsSceneLazy = dynamic(() => import("./points-scene"), { ssr: false });
