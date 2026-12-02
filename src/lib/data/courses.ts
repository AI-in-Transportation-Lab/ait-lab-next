import raw from "@/data/courses.json";
import { clean, img, slugify } from "./util";

export interface Course {
  slug: string;
  /** As in the data ("CE 4361. Highway Engineering"). */
  title: string;
  /** "CE 4361" */
  code: string;
  /** "Highway Engineering" */
  name: string;
  /** Empty string when the data has none. */
  schedule: string;
  /** Terms taught, split from the data ("Fall 2022", ...). */
  terms: string[];
  description: string;
  prerequisite?: { courseTitle: string; grade: string };
  level: string;
  image: string;
  imageWidth?: number;
  imageHeight?: number;
  lectures: { label: string; url: string }[];
  courseSite?: { label: string; url: string };
}

type RawCourse = (typeof raw)[number] & {
  prerequisite?: { courseTitle: string; grade: string };
  lectures?: { label: string; url: string }[];
  courseSite?: { label: string; url: string };
};

export function getCourses(): Course[] {
  return (raw as RawCourse[]).map((r) => {
    const m = /^([A-Z]{2,4}\s*\d{3,4})\s*[.:]\s*(.+)$/.exec(r.title.trim());
    const im = img(r.image);
    return {
      slug: slugify(m ? m[1] : r.title),
      title: clean(r.title),
      code: m ? m[1] : "",
      name: m ? m[2].trim() : clean(r.title),
      schedule: clean(r.schedule),
      terms: r.term.split(",").map(clean).filter(Boolean),
      description: r.description.trim(),
      prerequisite: r.prerequisite,
      level: r.level,
      image: r.image,
      imageWidth: im?.width,
      imageHeight: im?.height,
      lectures: r.lectures ?? [],
      courseSite: r.courseSite,
    };
  });
}

export function getCourse(slug: string): Course | undefined {
  return getCourses().find((c) => c.slug === slug);
}
