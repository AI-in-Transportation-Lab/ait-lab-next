import { DownloadSimple, EnvelopeSimple } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { GuideSign } from "@/components/ui/guide-sign";
import { Reveal } from "@/components/ui/reveal";
import { Section } from "@/components/ui/section";
import { publicFileSize } from "@/components/theses/file-size";
import { contactEmail } from "@/lib/seo/site";
import { getAnnualReports } from "@/lib/data/resources";

export type LabDocument = { label: string; href: string };

const baseDocuments: LabDocument[] = [
  { label: "Curriculum vitae", href: "/DasCV.pdf" },
  { label: "Bibliography", href: "/Das_Biblio.pdf" },
];

type WorkWithLabProps = {
  /** Sign title. */
  title?: string;
  /** Line above the email button. */
  intro?: string;
  /** Override the document rows. Default: CV, bibliography and every annual report from src/data/resources.json. */
  documents?: LabDocument[];
};

/**
 * The closing section, reusable on /about and /team. One static guide sign holds the email action and the
 * documents as download rows with file sizes (read at build time). The annual reports come from the same data
 * as the footer, so a new year appears here too. Needs no props and no page context.
 */
export function WorkWithLab({
  title = "Work with the lab",
  intro = "Write to us about research, a collaboration or joining the lab.",
  documents,
}: WorkWithLabProps = {}) {
  const docs: LabDocument[] =
    documents ?? [
      ...baseDocuments,
      ...getAnnualReports().map((r) => ({ label: `Annual report ${r.year}`, href: r.href })),
    ];
  return (
    <Section id="work-with-the-lab" spacing="page" tone="surface">
      <Container>
        <Reveal>
          <GuideSign title={title} titleAs="h2" size="lg" arrow={null}>
            <span className="mt-4 grid gap-x-16 gap-y-8 lg:w-[calc(min(100vw,1440px)-12rem)] lg:grid-cols-12">
              <span className="block lg:col-span-5">
                <span className="block max-w-[34ch] text-[1.125rem] sm:text-[1.25rem]">
                  {intro}
                </span>
                <span className="mt-6 block">
                  <Button
                    href={`mailto:${contactEmail}`}
                    variant="on-sign"
                    size="lg"
                    className="max-w-full max-sm:gap-2 max-sm:px-3 max-sm:text-sm"
                    iconStart={<EnvelopeSimple size={20} weight="bold" aria-hidden="true" />}
                  >
                    {contactEmail}
                  </Button>
                </span>
              </span>
              <span className="block lg:col-span-7">
                <span className="block border-t-2 border-sign-ink/60" />
                <ul>
                  {docs.map((d) => {
                    const size = publicFileSize(d.href);
                    return (
                      <li key={d.href} className="block border-b border-sign-ink/40">
                        <a
                          href={d.href}
                          className="group/doc -mx-3 flex min-h-16 items-center justify-between gap-4 rounded px-3 py-3 transition-colors duration-150 ease-road hover:bg-sign-hover focus-visible:[outline-offset:-2px] focus-visible:shadow-[inset_0_0_0_4px_var(--paint)]"
                        >
                          <span className="min-w-0">
                            <span className="block text-body font-bold text-sign-ink underline decoration-transparent decoration-2 underline-offset-4 transition-[text-decoration-color] duration-150 ease-road group-hover/doc:decoration-sign-ink">
                              {d.label}
                            </span>
                            <span className="block font-mono text-meta tabular text-sign-ink/90">
                              PDF{size ? `, ${size}` : ""}
                            </span>
                          </span>
                          <DownloadSimple
                            size={28}
                            weight="bold"
                            aria-hidden="true"
                            className="shrink-0 transition-transform duration-150 ease-road group-hover/doc:translate-y-0.5 motion-reduce:transition-none"
                          />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </span>
            </span>
          </GuideSign>
        </Reveal>
      </Container>
    </Section>
  );
}
