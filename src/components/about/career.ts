/**
 * Dr. Das's career, taken from the CV in public/DasCV.pdf (December 2026): education, appointments and
 * selected awards. Oldest first. Update this list when the CV changes.
 */

export type CareerEntry = {
  /** Start year. */
  from: number;
  /** End year. Null means the role continues today. Leave out for a one-year entry. */
  to?: number | null;
  title: string;
  place: string;
};

export const career: CareerEntry[] = [
  { from: 2007, title: "B.Sc. in Civil Engineering", place: "Bangladesh University of Engineering and Technology (BUET), Dhaka" },
  { from: 2007, to: 2008, title: "Project Engineer", place: "Mak Estate Developments, Dhaka, Bangladesh" },
  { from: 2008, to: 2010, title: "Quantity Surveyor", place: "Hennessey LLC, Dubai, United Arab Emirates" },
  { from: 2010, to: 2015, title: "Research Assistant and Research Fellow", place: "University of Louisiana at Lafayette" },
  { from: 2012, title: "M.S. in Civil Engineering", place: "University of Louisiana at Lafayette" },
  { from: 2014, title: "AASHTO High-Value Research Sweet Sixteen Award", place: "American Association of State Highway and Transportation Officials" },
  { from: 2015, title: "Ph.D. in Systems Engineering, civil engineering focus", place: "University of Louisiana at Lafayette" },
  { from: 2015, title: "Eno Leadership Development Fellow", place: "Eno Center for Transportation" },
  { from: 2015, to: 2022, title: "Assistant and Associate Research Scientist", place: "Texas A&M Transportation Institute, Bryan, TX" },
  { from: 2018, title: "TTI Young Researcher Award", place: "Texas A&M Transportation Institute" },
  { from: 2022, title: "Artificial Intelligence in Highway Safety", place: "First book, CRC Press" },
  { from: 2022, title: "Co-founded ATX Science", place: "Startup company, Chief Project Advisor" },
  { from: 2022, to: 2026, title: "Assistant Professor of Civil Engineering", place: "Texas State University, San Marcos, TX" },
  { from: 2025, title: "Presidential Distinction Award", place: "College of Science and Engineering, Texas State University" },
  { from: 2026, title: "Licensed Professional Engineer (P.E.)", place: "State of Texas, license no. 162652" },
  { from: 2026, title: "ACM Computing Surveys 2025 Outstanding Paper Award", place: "Association for Computing Machinery" },
  { from: 2026, title: "AASHTO High-Value Research Honorable Mention", place: "American Association of State Highway and Transportation Officials" },
  { from: 2026, title: "Alpha Chi Favorite Professor", place: "Alpha Chi National Honor Society, Texas State University" },
  { from: 2026, to: null, title: "Associate Professor of Civil Engineering", place: "Texas State University, San Marcos, TX" },
];
