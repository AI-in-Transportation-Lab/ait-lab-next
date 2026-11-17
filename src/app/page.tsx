import type { Metadata } from "next";
import { Hero } from "@/components/home/hero";
import { NewsSection } from "@/components/home/news-section";
import { OngoingSection } from "@/components/home/ongoing-section";
import { PeopleSection } from "@/components/home/people-section";
import { ResearchSection } from "@/components/home/research-section";
import { TimelineSection } from "@/components/home/timeline-section";
import { ToolsSection } from "@/components/home/tools-section";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildMetadata({
  title: "AI in Transportation Lab at Texas State University",
  description:
    "The AIT Lab at Texas State University uses AI and statistics to make the whole transportation system safer, from roadway design and speed to pedestrians, rail crossings and automated vehicles.",
  path: "/",
});

export default function Home() {
  return (
    <>
      <Hero />
      <OngoingSection />
      <TimelineSection />
      <ToolsSection />
      <ResearchSection />
      <PeopleSection />
      <NewsSection />
    </>
  );
}
