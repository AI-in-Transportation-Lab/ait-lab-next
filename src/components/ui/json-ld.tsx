import type { JsonLdNode } from "@/lib/seo/jsonld";

type JsonLdProps = {
  data: JsonLdNode | JsonLdNode[];
};

/** Renders structured data as a script tag. `<` is escaped so content cannot close the tag. */
export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
