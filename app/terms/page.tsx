import type { Metadata } from "next";
import Section from "@/components/Section";
import Button from "@/components/Button";
import Brand from "@/components/Brand";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Terms of Service",
  description:
    "Where to find the terms that apply to Ch'rps, and how to request a copy.",
  path: "/terms",
});

const CONTACT_EMAIL = "contact@usechrps.com";

export default function TermsPage() {
  return (
    <Section>
      <div className="mx-auto max-w-2xl">
        <h1 className="font-heading text-4xl font-semibold text-ink">
          Terms of Service
        </h1>
        <p className="mt-5 text-muted">
          The terms that govern use of the <Brand /> app and web dashboard are
          provided to each business as part of setting up its <Brand />{" "}
          account. We don&rsquo;t publish a separate copy on this site yet.
        </p>
        <p className="mt-4 text-muted">
          To request a copy of the terms before you sign up, or if you have a
          question about them, email{" "}
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="font-semibold text-brand hover:underline"
          >
            {CONTACT_EMAIL}
          </a>{" "}
          or use the contact form.
        </p>
        <p className="mt-4 text-muted">
          For how <Brand /> handles information, see the{" "}
          <a
            href="https://www.chrps.app/privacy"
            className="font-semibold text-brand hover:underline"
          >
            Privacy Policy
          </a>
          .
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button href="/contact">Contact us</Button>
          <Button href="/pricing" variant="secondary">
            See pricing
          </Button>
        </div>
      </div>
    </Section>
  );
}
