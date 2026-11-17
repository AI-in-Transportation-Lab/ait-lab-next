/**
 * Text carried over word for word from the previous About page (first person bio, interview)
 * and the previous home page (books). Do not reword.
 */

export const ownWords: string[] = [
  "I am Subasish. I grew up in Chattogram, Bangladesh. I am a tenure-track Assistant Professor of Civil Engineering program (Ingram School of Engineering) at Texas State University. Previously, I worked as an Associate Research Scientist at Texas A&M Transportation Institute (TTI) for almost 7 years. I am still affiliated with TTI as a part-time employee. I have more than 13 years of experience related to roadway safety, traffic operation, and CAV technologies.",
  "My major areas of expertise include database management, statistical analysis, and machine learning with an emphasis on safety and transportation operations, spatial analysis with modern web GIS tools, computer programming (R, Python, VBA, HTML, and JavaScript), interactive data visualization, and deep learning tools for CV/AV technologies.",
  "I have published more than 120 technical reports and journal articles. I am an active member of ITE and ASCE. I am an Eno Fellow. I recently served as vice-president of membership of Young Professionals in Transportation Houston chapter.",
];

export const interview = {
  issueUrl: "https://tti.mydigitalpublication.co.uk/publication/?i=672384",
  before:
    "Researchers at Texas A&M Transportation Institute are using AI to predict exactly where and when crashes will occur so that road authorities can prioritize funding for safety improvements in a more targeted fashion than ever before. Traffic Technology International interviewed Subasish Das on this issue. This issue was featured in Texas Transportation International’s",
  issueLabel: "September 2020",
  after: "issue.",
  questions: [
    {
      q: "Q1. Can AI algorithms deliver more accurate predictions?",
      a: "In the conventional model we just use roadway geometric information and traffic volume. But other data such as operating speed — which is very important in predicting crash severity — and weather conditions are never used in the statistical model. In the AI tools we can import this kind of granular information, which helps us to make it much more accurate. In conventional statistical models, we develop annual crash predictions. So, we can say that on that road, annually, 20 crashes will happen. But in one AI project I recently finished for USDOT for their Safety Data Initiative project, we developed a daily model. And we are now trying to get even more detail, down to daytime crashes versus nighttime crashes.",
    },
    {
      q: "Q2. Why AI in highway safety analysis?",
      a: "Conventional statistical models cannot process big data and data stream-related problems. We need some advanced AI to get that done and from there we can offer predictions that are daily or even hourly. Once the predictions are delivered, road authorities can view them on a heat map to help decide in which areas they will invest in countermeasures in an attempt to improve safety and cool the accident hot spots.",
    },
  ],
};

/** One sentence from the interview answers below, verbatim, shown large as a pull quote. */
export const pullQuote = "Conventional statistical models cannot process big data and data stream-related problems.";

export const books = [
  {
    title: "Artificial Intelligence in Highway Safety",
    authors: "Subasish Das",
    publisher: "Routledge",
    href: "https://www.routledge.com/Artificial-Intelligence-in-Highway-Safety/Das/p/book/9780367436704",
    image: "/images/books/aihs1.webp",
  },
  {
    title: "Urban Human Mobility: Practices, Analytics, and Strategies for Smart Cities",
    authors: "X. Huang, X. Ye, K. Stewart, S. Das",
    publisher: "Routledge",
    href: "https://www.routledge.com/Urban-Human-Mobility-Practices-Analytics-and-Strategies-for-Smart-Cities/Huang-Ye-Stewart-Das/p/book/9781032821627",
    image: "/images/books/urban_book.webp",
  },
];
