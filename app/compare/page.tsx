import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Check, Minus } from "lucide-react";
import Section from "@/components/Section";
import Button from "@/components/Button";
import Brand from "@/components/Brand";
import Link from "next/link";

export const metadata: Metadata = pageMetadata({
  title: "NFC Checklist App vs. Paper, Checkbox Apps & Cameras",
  description:
    "Compare NFC tap verification with paper checklists, checkbox apps and security cameras, and see why a tap proves the closing work got done.",
  path: "/compare",
});

const columns = ["Paper", "Checkbox app", "Cameras", "Ch'rps tap"] as const;

// true = yes, false = no
const rows: { label: string; values: [boolean, boolean, boolean, boolean] }[] = [
  { label: "Proves the person was at the station", values: [false, false, true, true] },
  { label: "Timestamped as it happens", values: [false, true, true, true] },
  { label: "Says who did the task", values: [false, true, false, true] },
  { label: "Can't be filled in after the fact", values: [false, false, true, true] },
  { label: "Records readings and notes", values: [true, true, false, true] },
  { label: "No one has to review hours of footage", values: [true, true, false, true] },
  { label: "Export for an inspector", values: [false, true, false, true] },
];

export default function ComparePage() {
  return (
    <>
      <Section className="text-center">
        <h1 className="font-heading text-4xl font-semibold text-ink md:text-5xl">
          A tap is proof. A checkbox is a promise.
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-muted">
          Paper sheets get initialed at the end of the night. Checkbox apps
          can be ticked from the couch. Cameras record everything and answer
          nothing. <Brand /> asks for one thing: be at the machine.
        </p>
      </Section>

      <Section bg="bg-card" tightTop>
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="p-4 font-semibold text-ink">&nbsp;</th>
                {columns.map((c) => (
                  <th
                    key={c}
                    className={`p-4 text-center font-semibold ${
                      c === "Ch'rps tap" ? "text-brand" : "text-ink"
                    }`}
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-b border-border last:border-0">
                  <td className="p-4 text-muted">{r.label}</td>
                  {r.values.map((v, i) => (
                    <td key={i} className="p-4 text-center">
                      {v ? (
                        <Check
                          size={18}
                          className="mx-auto text-brand"
                          aria-label="Yes"
                        />
                      ) : (
                        <Minus
                          size={18}
                          className="mx-auto text-muted"
                          aria-label="No"
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-xs text-muted">
          General comparison of the approaches. Individual products vary.
        </p>
      </Section>

      <Section bg="bg-card">
        <h2 className="text-center font-heading text-3xl font-semibold text-ink">
          How each approach holds up at closing time
        </h2>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="rounded-[var(--radius-card)] border border-border bg-white p-6">
            <h3 className="text-lg font-semibold text-ink">Paper checklists</h3>
            <p className="mt-3 text-sm text-muted">
              Paper is cheap and familiar, and it works fine as a reminder of
              what needs doing. The weak point is the record itself. A sheet
              can be initialed from anywhere, filled in all at once at the end
              of the night, or lost before anyone reviews it. When an inspector
              or an owner asks what happened last Tuesday, someone has to dig
              through a stack of paper.
            </p>
          </div>
          <div className="rounded-[var(--radius-card)] border border-border bg-white p-6">
            <h3 className="text-lg font-semibold text-ink">Checkbox apps</h3>
            <p className="mt-3 text-sm text-muted">
              A checklist app fixes the lost-paper problem and timestamps each
              tick. But a tick still only says that someone pressed a button.
              Unless the app requires the person to be at the station, the
              list can be completed from the front counter, the back office,
              or the couch.
            </p>
          </div>
          <div className="rounded-[var(--radius-card)] border border-border bg-white p-6">
            <h3 className="text-lg font-semibold text-ink">Security cameras</h3>
            <p className="mt-3 text-sm text-muted">
              Cameras do show who was where, but only if someone watches the
              footage. That turns the owner into the auditor, scrubbing through
              video after hours. Footage also doesn&rsquo;t record the
              readings, notes or photos that go with a check, like a cooler
              temperature or a sanitizer test.
            </p>
          </div>
          <div className="rounded-[var(--radius-card)] border border-brand bg-white p-6">
            <h3 className="text-lg font-semibold text-ink">
              <Brand /> NFC taps
            </h3>
            <p className="mt-3 text-sm text-muted">
              An NFC tag is placed at the station: the soft-serve machine, the
              walk-in, the register. The task is completed by tapping the tag
              with the employee&rsquo;s own phone, so the person has to be
              standing there. Each tap records who, where and when, along with
              any reading, note or required photo.
            </p>
          </div>
        </div>
      </Section>

      <Section>
        <div className="mx-auto max-w-2xl">
          <h2 className="font-heading text-2xl font-semibold text-ink">
            What to look for in a checklist app
          </h2>
          <p className="mt-4 text-muted">
            If you&rsquo;re comparing checklist apps for a treat shop, drink
            shop or restaurant, these are the questions worth asking:
          </p>
          <ul className="mt-4 space-y-3 text-sm text-muted">
            {[
              "Does completing a task prove the person was physically at the station?",
              "Can a new hire see step-by-step instructions for each task?",
              "Does someone get reminded when a list is due, and alerted when it's missed?",
              "Are rushed, rubber-stamped lists flagged for review?",
              "Can you export the history for a health inspector?",
              "Is pricing per location or per employee, and what happens to the bill when staff turn over?",
            ].map((q) => (
              <li key={q} className="flex items-start gap-3">
                <Check
                  size={16}
                  className="mt-0.5 shrink-0 text-brand"
                  aria-hidden="true"
                />
                {q}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-muted">
            <Brand /> answers yes to the first five. On pricing, it&rsquo;s a
            flat $49 a month per location, for one shop or many, with every
            feature included and unlimited staff.{" "}
            <Link href="/pricing" className="font-semibold text-brand hover:underline">
              See pricing
            </Link>
            .
          </p>
        </div>
      </Section>

      <Section bg="bg-card">
        <div className="mx-auto max-w-2xl">
          <h2 className="font-heading text-2xl font-semibold text-ink">
            Where tap verification fits
          </h2>
          <p className="mt-4 text-muted">
            Tap verification matters most for the recurring jobs that are easy
            to skip and expensive to miss: soft-serve and froyo machine
            cleaning, ice machine and syrup-line cleaning, opening and closing
            lists, temperature logs and one-person closes. See how it works for{" "}
            <Link href="/solutions/treat-shops" className="font-semibold text-brand hover:underline">
              treat shops
            </Link>
            ,{" "}
            <Link href="/solutions/drink-shops" className="font-semibold text-brand hover:underline">
              drink shops
            </Link>{" "}
            and{" "}
            <Link href="/solutions/restaurants" className="font-semibold text-brand hover:underline">
              restaurants
            </Link>
            , or start with a free{" "}
            <Link
              href="/resources/soft-serve-machine-cleaning-checklist"
              className="font-semibold text-brand hover:underline"
            >
              soft-serve machine cleaning checklist
            </Link>
            .
          </p>
        </div>
      </Section>

      <Section bg="bg-card">
        <div className="mx-auto max-w-2xl">
          <h2 className="font-heading text-2xl font-semibold text-ink">
            Comparing <Brand /> with Jolt?
          </h2>
          <p className="mt-4 text-muted">
            Jolt is now part of SmartSense, where its checklists are sold as
            SmartSense Operate. See how <Brand /> compares as a simpler, flat
            $49/month per location option for treat shops, drink shops and
            restaurants.
          </p>
          <div className="mt-6">
            <Button href="/compare/jolt-alternative" variant="secondary">
              See the Jolt / SmartSense comparison
            </Button>
          </div>
        </div>
      </Section>

      <Section>
        <div className="mx-auto max-w-2xl">
          <h2 className="font-heading text-2xl font-semibold text-ink">
            Why presence matters
          </h2>
          <p className="mt-4 text-muted">
            The work that gets skipped is the work nobody sees: the machine
            teardown at closing, the sanitizer check, the walk-in temperature.
            A checkbox records that someone said it was done. A tap records
            that someone was standing there when they said it.
          </p>
          <p className="mt-4 text-muted">
            <Brand /> also flags lists that are being completed suspiciously
            fast, so a rubber-stamped close shows up in your reports instead
            of at your next inspection.
          </p>
          <div className="mt-8">
            <Button href="/signup">Let&rsquo;s talk</Button>
          </div>
        </div>
      </Section>
    </>
  );
}
