import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Section from "@/components/Section";
import Button from "@/components/Button";
import Brand from "@/components/Brand";
import { RESOURCES, getResource } from "@/lib/resources";
import { pageMetadata } from "@/lib/seo";
import PrintButton from "@/components/PrintButton";
import Link from "next/link";

export function generateStaticParams() {
  return RESOURCES.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const resource = getResource(slug);
  if (!resource) return {};
  return pageMetadata({
    title: resource.seoTitle ?? resource.title,
    description: resource.description,
    path: "/resources/" + resource.slug,
  });
}

export default async function ResourcePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const resource = getResource(slug);
  if (!resource) notFound();

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: resource.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <Section className="print-area">
        <div className="mx-auto max-w-2xl">
          <p className="font-data mb-3 text-xs uppercase tracking-wide text-brand">
            Checklist
          </p>
          <h1 className="font-heading text-4xl font-semibold text-ink">
            {resource.title}
          </h1>
          <p className="mt-4 text-muted">{resource.intro}</p>

          <div className="no-print mt-6">
            <PrintButton />
          </div>

          <div className="mt-10 space-y-8">
            {resource.sections.map((s) => (
              <div key={s.heading}>
                <h2 className="text-lg font-semibold text-ink">{s.heading}</h2>
                <ul className="mt-3 space-y-2">
                  {s.items.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 text-sm text-muted"
                    >
                      <span
                        className="mt-0.5 h-4 w-4 shrink-0 rounded-sm border border-border"
                        aria-hidden="true"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-4 border-t border-border pt-6 text-sm text-muted sm:grid-cols-3">
            <p>Completed by: ______________</p>
            <p>Date: ______________</p>
            <p>Time: ______________</p>
          </div>
        </div>
      </Section>

      <Section bg="bg-card" tightTop className="no-print">
        <div className="mx-auto max-w-2xl">
          {resource.guide.map((g) => (
            <div key={g.heading} className="mt-10 first:mt-0">
              <h2 className="font-heading text-2xl font-semibold text-ink">
                {g.heading}
              </h2>
              {g.paragraphs.map((para) => (
                <p key={para} className="mt-4 text-muted">
                  {para}
                </p>
              ))}
            </div>
          ))}
          <p className="mt-8 text-sm text-muted">
            Related:{" "}
            <Link href="/solutions/treat-shops" className="font-semibold text-brand hover:underline">
              checklists for treat shops
            </Link>
            {", "}
            <Link href="/compare" className="font-semibold text-brand hover:underline">
              NFC tap vs. paper checklists
            </Link>
            {" and "}
            <Link href="/resources" className="font-semibold text-brand hover:underline">
              more free checklists
            </Link>
            .
          </p>
        </div>
      </Section>

      <Section className="no-print">
        <div className="mx-auto max-w-2xl">
          <h2 className="font-heading text-2xl font-semibold text-ink">
            Questions about this checklist
          </h2>
          <dl className="mt-6 space-y-6">
            {resource.faqs.map((f) => (
              <div key={f.q}>
                <dt className="font-semibold text-ink">{f.q}</dt>
                <dd className="mt-1 text-sm text-muted">{f.a}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8">
            <PrintButton />
          </div>
        </div>
      </Section>

      <Section bg="bg-card" className="no-print">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-heading text-2xl font-semibold text-ink">
            A signature isn&rsquo;t proof. A tap is.
          </h2>
          <p className="mt-3 text-muted">
            <Brand /> turns a list like this into taps at the machine, so you
            know it got done — not just that it got initialed.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button href="/signup">Let&rsquo;s talk</Button>
            <Button href="/resources" variant="secondary">
              More resources
            </Button>
          </div>
        </div>
      </Section>
    </>
  );
}
