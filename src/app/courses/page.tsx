import type { Metadata } from "next";
import { Container } from "@/components/ui/container";
import { JsonLd } from "@/components/ui/json-ld";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { BigStat } from "@/components/ui/big-stat";
import { CourseEntry } from "@/components/courses/course-entry";
import { getCourses } from "@/lib/data/courses";
import { breadcrumbList, course } from "@/lib/seo/jsonld";
import { buildMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = buildMetadata({
  title: "Courses",
  description:
    "Courses taught by Dr. Das at Texas State University: highway engineering, traffic engineering and artificial intelligence applications in civil engineering.",
  path: "/courses",
});

export default function CoursesPage() {
  const courses = getCourses();
  return (
    <>
      <JsonLd
        data={[
          breadcrumbList([{ name: "Courses", path: "/courses" }]),
          ...courses.map((c) =>
            course({ name: c.title, path: `/courses#${c.slug}`, description: c.description, courseCode: c.code || undefined }),
          ),
        ]}
      />
      <PageHeader
        title="Courses"
        intro="Courses we teach at Texas State University, with when they meet, the terms they have run, what you need first, and the lecture material that is online."
        meta={<BigStat size="md" value={courses.length} label="courses" source="Texas State University" />}
      />
      <Section spacing="page">
        <Container>
          <div>
            {courses.map((c, i) => (
              <CourseEntry key={c.slug} course={c} index={i} priority={i < 2} />
            ))}
          </div>
        </Container>
      </Section>
    </>
  );
}
