"use client";

import { useRef, useState } from "react";
import { Check, Copy } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/ui/button";

type Kind = "bibtex" | "apa";

/** BibTeX from the data keeps its source indentation (the first line flush, the rest deeply indented). Tidy it. */
function tidyBibtex(raw: string): string {
  return raw
    .trim()
    .split("\n")
    .map((line, i) => {
      const t = line.trim();
      return i === 0 || t === "}" ? t : `  ${t}`;
    })
    .join("\n");
}

function CitationBlock({
  heading,
  kind,
  text,
  onCopy,
  copied,
}: {
  heading: string;
  kind: Kind;
  text: string;
  onCopy: (kind: Kind, text: string) => void;
  copied: boolean;
}) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="type-card text-sign-ink">{heading}</h3>
        <Button
          variant="on-sign"
          onClick={() => onCopy(kind, text)}
          iconStart={copied ? <Check size={18} weight="bold" aria-hidden="true" /> : <Copy size={18} weight="bold" aria-hidden="true" />}
        >
          {copied ? "Copied" : `Copy ${heading}`}
        </Button>
      </div>
      <pre
        tabIndex={0}
        aria-label={`${heading} text`}
        className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded border border-sign-ink/40 bg-bg p-4 font-mono text-meta leading-relaxed text-ink-2 [overflow-wrap:anywhere]"
      >
        {text}
      </pre>
    </div>
  );
}

/**
 * BibTeX and APA citation in a guide-sign panel, with copy buttons. A polite live region announces the result.
 * The panel reuses the sign frame (green fill, inset white border) from GuideSign, which cannot hold buttons.
 */
export function CitationBox({ bibtex, apa }: { bibtex?: string; apa: string }) {
  const [copied, setCopied] = useState<Kind | null>(null);
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function onCopy(kind: Kind, text: string) {
    const label = kind === "bibtex" ? "BibTeX" : "APA";
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
      setMessage(`${label} citation copied to the clipboard.`);
    } catch {
      setCopied(null);
      setMessage(`Could not copy. Select the ${label} text and copy it by hand.`);
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setCopied(null);
      setMessage("");
    }, 2500);
  }

  return (
    <section
      id="cite"
      aria-labelledby="cite-heading"
      className="sign-scope relative scroll-mt-4 rounded-sign bg-sign px-6 py-8 text-sign-ink before:pointer-events-none before:absolute before:inset-2 before:rounded-[8px] before:border-2 before:border-sign-ink before:content-[''] sm:px-12 sm:py-12"
    >
      <div className="relative">
        <h2 id="cite-heading" className="type-h2-md text-sign-ink">
          Cite this paper
        </h2>
        <div className="mt-8 grid gap-10">
          <CitationBlock heading="APA" kind="apa" text={apa} onCopy={onCopy} copied={copied === "apa"} />
          {bibtex ? (
            <CitationBlock heading="BibTeX" kind="bibtex" text={tidyBibtex(bibtex)} onCopy={onCopy} copied={copied === "bibtex"} />
          ) : null}
        </div>
        <p role="status" aria-live="polite" className="mt-4 min-h-5 font-mono text-meta text-sign-ink">
          {message}
        </p>
      </div>
    </section>
  );
}
