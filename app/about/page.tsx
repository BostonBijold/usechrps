import type { Metadata } from "next";
import Link from "next/link";
import Section from "@/components/Section";
import Button from "@/components/Button";
import Brand from "@/components/Brand";
import AppIcon from "@/components/AppIcon";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "About — NFC Checklist Verification for Small Shops",
  description:
    "What Ch'rps does: NFC tap-verified shift checklists, Par Sheet inventory tracking and an NFC time clock for treat shops, drink shops and restaurants.",
  path: "/about",
});

const parts = [
  {
    icon: "nfc",
    title: "NFC checklist verification",
    body: "Tags go where the work happens — the soft-serve machine, the walk-in, the register. A task is completed by tapping the tag with the employee's own phone, so the record shows who did it, where, and when.",
    href: "/how-it-works",
    link: "How it works",
  },
  {
    icon: "package",
    title: "Par Sheet tracking",
    body: "Crews log counts for supplies and stock against par levels, and low items are flagged so restocking doesn't depend on someone remembering.",
    href: "/features#par-sheets",
    link: "See Par Sheets",
  },
  {
    icon: "clock",
    title: "NFC time clock",
    body: "Staff clock in and out with a tap on the location's tag. Managers get weekly hours per employee and a CSV ready for their payroll provider.",
    href: "/time-tracking",
    link: "See the time clock",
  },
];

export default function AboutPage() {
  return (
    <>
      <Section>
        <div className="mx-auto max-w-2xl">
          <h1 className="font-heading text-4xl font-semibold text-ink">
            About <Brand />
          </h1>
          <p className="mt-5 text-muted">
            <Brand /> turns the shift checklist into an honest record.
            Fridge and freezer temps, restroom checks, cash counts, opening and
            closing tasks — logged as they happen, not reconstructed at the end
            of a shift.
          </p>
          <p className="mt-4 text-muted">
            <Brand /> is built for the shops where the hardest work happens
            when the owner isn&rsquo;t there: treat shops like soft-serve,
            froyo and ice cream stores, drink shops like soda, coffee and
            drive-thru stands, and restaurants. In those shops, the machine
            teardown, the sanitizer check and the walk-in temperature are easy
            to skip and hard to verify after the fact.
          </p>
          <p className="mt-4 text-muted">
            Instead of a checkbox or an initial on a paper sheet, <Brand />{" "}
            asks for physical presence. NFC tags are placed at each station,
            and the person doing the task taps the tag with their phone. The
            result is a timestamped record you can review from anywhere, with
            reminders for the crew and alerts when a list is missed.
          </p>
        </div>
      </Section>

      <Section bg="bg-card" tightTop>
        <h2 className="text-center font-heading text-3xl font-semibold text-ink">
          What <Brand /> includes
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {parts.map((p) => (
            <div
              key={p.title}
              className="flex flex-col rounded-[var(--radius-card)] border border-border bg-white p-6"
            >
              <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-card text-brand">
                <AppIcon name={p.icon} size={22} />
              </span>
              <h3 className="text-base font-semibold text-ink">{p.title}</h3>
              <p className="mt-2 flex-1 text-sm text-muted">{p.body}</p>
              <Link
                href={p.href}
                className="mt-4 text-sm font-semibold text-brand hover:underline"
              >
                {p.link} &rarr;
              </Link>
            </div>
          ))}
        </div>
      </Section>

      <Section>
        <div className="mx-auto max-w-2xl">
          <h2 className="font-heading text-2xl font-semibold text-ink">
            Simple pricing, per location
          </h2>
          <p className="mt-4 text-muted">
            <Brand /> is a flat $49 a month per location, for a single shop or
            a multi-unit group, with every feature included and unlimited
            staff. NFC tag kits are a separate one-time hardware cost.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button href="/signup">Let&rsquo;s talk</Button>
            <Button href="/pricing" variant="secondary">
              See pricing
            </Button>
          </div>
        </div>
      </Section>
    </>
  );
}
