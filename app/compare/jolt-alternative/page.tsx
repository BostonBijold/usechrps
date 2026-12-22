import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import Section from "@/components/Section";
import Button from "@/components/Button";
import Brand from "@/components/Brand";

export const metadata: Metadata = pageMetadata({
  title: "Jolt Alternative: SmartSense Operate vs. Ch'rps",
  description:
    "Looking for a Jolt alternative? Compare SmartSense Operate (formerly Jolt) with Ch'rps, a $49/month per location NFC checklist, Par Sheet and time clock app for treat shops, drink shops and restaurants.",
  path: "/compare/jolt-alternative",
});

const rows: { label: string; jolt: string; chrps: string }[] = [
  {
    label: "Pricing",
    jolt: "Quote-based / enterprise pricing",
    chrps: "Flat $49/month per location, published on the pricing page",
  },
  {
    label: "Staff",
    jolt: "Ask SmartSense for quote details",
    chrps: "Unlimited staff, no per-employee fees",
  },
  {
    label: "Built around",
    jolt: "Digital checklists, SOPs and daily tasks (SmartSense Operate), with sensors, probes, labeling, scheduling and audits available as other SmartSense ONE modules",
    chrps: "NFC-verified checklists, Par Sheet tracking and an NFC time clock",
  },
  {
    label: "Proof a task happened at the station",
    jolt: "Depends on configuration; ask SmartSense",
    chrps: "Tasks are completed by tapping an NFC tag at the station with the employee's phone",
  },
  {
    label: "Temperature monitoring hardware",
    jolt: "SmartSense sensors and probes, sold as separate modules",
    chrps: "No sensor hardware; staff log readings on form tasks",
  },
  {
    label: "Food-prep labeling",
    jolt: "SmartSense Label module",
    chrps: "Not offered",
  },
  {
    label: "Typical fit",
    jolt: "Larger multi-unit restaurant groups that need enterprise monitoring, labeling or audit modules",
    chrps: "Independent and 2–10 location treat shops, drink shops and restaurants",
  },
];

const smartsenseReasons = [
  "You need automated temperature monitoring with sensors or probes across coolers, freezers and equipment.",
  "You rely on food-prep date labeling with label printers.",
  "You want scheduling, digital audits with scoring, or work orders in the same platform.",
  "You run a large multi-unit group and want one enterprise vendor for monitoring, compliance and operations.",
];

const chrpsReasons = [
  "You mainly need opening, closing and cleaning checklists that prove someone was at the station.",
  "You run an independent shop or a handful of locations and want a flat, published price per location.",
  "You want Par Sheet counts and a tap-to-clock time clock alongside checklists, without buying extra modules.",
  "You want your crew using their own phones, with no shared logins.",
];

const faqs = [
  {
    q: "Is Jolt now SmartSense?",
    a: "Yes. Jolt is now part of SmartSense, and SmartSense describes Jolt as part of SmartSense ONE. Jolt's checklists, SOPs and daily tasks map to the SmartSense Operate module, while sensors, probes, labeling and scheduling are separate modules.",
  },
  {
    q: "How much does Ch'rps cost compared with Jolt / SmartSense?",
    a: "Ch'rps is a flat $49/month per location, for one shop or many, with every feature included and unlimited staff. SmartSense pricing is quote-based, so ask SmartSense for a quote that covers the modules you need.",
  },
  {
    q: "Does Ch'rps replace temperature probes or sensors?",
    a: "No. Ch'rps doesn't sell sensor or probe hardware. Staff log readings, such as a walk-in temperature, on form tasks, and each log is tied to a tap at the station. If you need automated, continuous temperature monitoring, a sensor platform like SmartSense may fit better.",
  },
  {
    q: "Does Ch'rps print food-prep labels?",
    a: "No. Ch'rps focuses on NFC-verified checklists, Par Sheets and an NFC time clock. If labeling is central to your operation, SmartSense offers a labeling module.",
  },
  {
    q: "How does Ch'rps verify a checklist was done?",
    a: "NFC tags are placed where the work happens, such as the soft-serve machine, the walk-in or the register. A task is completed by tapping the tag with the employee's own phone, so the record shows who did it, where and when. You can also require a photo for the tasks that matter most.",
  },
  {
    q: "Can I try Ch'rps in one shop first?",
    a: "Yes. Contact us to ask about a pilot at a single location with a starter tag kit before rolling out more widely.",
  },
];

export default function JoltAlternativePage() {
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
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

      <Section className="text-center">
        <p className="font-data mb-3 text-xs uppercase tracking-wide text-brand">
          Jolt alternative
        </p>
        <h1 className="font-heading text-4xl font-semibold text-ink md:text-5xl">
          A simpler Jolt alternative for small shops.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted">
          Jolt is now part of SmartSense, where its checklists are sold as
          SmartSense Operate within the SmartSense ONE suite. If you&rsquo;re
          looking for a Jolt or SmartSense Operate alternative for a treat
          shop, drink shop or restaurant, <Brand /> is an NFC-verified
          checklist, Par Sheet and time clock app at a flat $49/month per
          location, with unlimited staff.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button href="/contact">Ask about a pilot</Button>
          <Button href="/pricing" variant="secondary">
            See pricing
          </Button>
        </div>
      </Section>

      <Section bg="bg-card" tightTop>
        <h2 className="text-center font-heading text-3xl font-semibold text-ink">
          SmartSense (Jolt) vs. <Brand />
        </h2>
        <div className="mt-10 overflow-x-auto rounded-[var(--radius-card)] border border-border bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="p-4 font-semibold text-ink">&nbsp;</th>
                <th className="p-4 font-semibold text-ink">
                  SmartSense (formerly Jolt)
                </th>
                <th className="p-4 font-semibold text-brand">
                  <Brand />
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-b border-border last:border-0">
                  <td className="p-4 font-semibold text-ink">{r.label}</td>
                  <td className="p-4 align-top text-muted">{r.jolt}</td>
                  <td className="p-4 align-top text-muted">{r.chrps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs text-muted">
          SmartSense and Jolt are trademarks of their respective owner. This
          comparison is based on SmartSense&rsquo;s public description of its
          SmartSense ONE modules and may not reflect every plan or
          configuration. Check with SmartSense for current details.
        </p>
      </Section>

      <Section>
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-[var(--radius-card)] border border-border bg-white p-6">
            <h2 className="font-heading text-2xl font-semibold text-ink">
              When SmartSense (Jolt) makes more sense
            </h2>
            <ul className="mt-5 space-y-3 text-sm text-muted">
              {smartsenseReasons.map((r) => (
                <li key={r} className="flex items-start gap-3">
                  <Check size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden="true" />
                  {r}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[var(--radius-card)] border border-brand bg-white p-6">
            <h2 className="font-heading text-2xl font-semibold text-ink">
              When <Brand /> makes more sense
            </h2>
            <ul className="mt-5 space-y-3 text-sm text-muted">
              {chrpsReasons.map((r) => (
                <li key={r} className="flex items-start gap-3">
                  <Check size={16} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
                  {r}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section bg="bg-card">
        <div className="mx-auto max-w-2xl">
          <h2 className="font-heading text-2xl font-semibold text-ink">
            What switching looks like
          </h2>
          <p className="mt-4 text-muted">
            Most shops start by listing the recurring jobs that get skipped:
            machine cleaning, opening and closing lists, temperature logs and
            one-person closes. In <Brand />, those become task lists with
            step-by-step instructions, and NFC tags go at the stations where
            the work happens. Your crew taps the tag with their own phone to
            complete each task.
          </p>
          <p className="mt-4 text-muted">
            See{" "}
            <Link href="/how-it-works" className="font-semibold text-brand hover:underline">
              how it works
            </Link>
            , compare{" "}
            <Link href="/compare" className="font-semibold text-brand hover:underline">
              NFC taps with paper, checkbox apps and cameras
            </Link>
            , or browse free{" "}
            <Link href="/resources" className="font-semibold text-brand hover:underline">
              printable checklists
            </Link>{" "}
            for froyo, soda, ice cream, coffee and bakery shops.
          </p>
        </div>
      </Section>

      <Section>
        <div className="mx-auto max-w-2xl">
          <h2 className="font-heading text-2xl font-semibold text-ink">
            Questions about switching from Jolt
          </h2>
          <dl className="mt-6 space-y-6">
            {faqs.map((f) => (
              <div key={f.q}>
                <dt className="font-semibold text-ink">{f.q}</dt>
                <dd className="mt-1 text-sm text-muted">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Section>

      <Section bg="bg-brand" className="text-center">
        <h2 className="font-heading text-3xl font-semibold text-white">
          Try <Brand /> in one shop first.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-white/90">
          Ask about a pilot at a single location with a starter tag kit, so you
          can test NFC-verified checklists in a real shop before rolling out.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button href="/contact" variant="inverse">
            Contact us
          </Button>
        </div>
      </Section>
    </>
  );
}
