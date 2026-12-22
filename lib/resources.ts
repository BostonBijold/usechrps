export type ChecklistResource = {
  seoTitle?: string;
  slug: string;
  title: string;
  description: string;
  intro: string;
  sections: { heading: string; items: string[] }[];
  /** Extra guidance under the checklist, to make the page useful beyond the list itself. */
  guide: { heading: string; paragraphs: string[] }[];
  faqs: { q: string; a: string }[];
};

export const RESOURCES: ChecklistResource[] = [
  {
    slug: "soft-serve-machine-cleaning-checklist",
    seoTitle: "Soft-Serve Machine Cleaning Checklist (Free Printable)",
    title: "Soft-serve machine cleaning checklist",
    description:
      "A printable daily cleaning checklist for soft-serve and froyo machines, with a place to note who did it and when.",
    intro:
      "A starting-point checklist for the daily teardown and clean of a soft-serve or froyo machine. Always follow your equipment manufacturer's instructions and your local health department's requirements — this is a template, not a substitute for either.",
    sections: [
      {
        heading: "Before you start",
        items: [
          "Wash and sanitize hands; put on clean gloves",
          "Gather brushes, sanitizer, clean towels and a parts tray",
          "Confirm sanitizer concentration with a test strip",
        ],
      },
      {
        heading: "Teardown",
        items: [
          "Empty remaining product per your procedure",
          "Disassemble nozzle, door, beater and seals",
          "Note any worn or damaged o-rings or seals",
        ],
      },
      {
        heading: "Clean and sanitize",
        items: [
          "Wash all parts with brushes; rinse thoroughly",
          "Sanitize parts and let air dry",
          "Clean and sanitize the hopper and the machine's exterior",
          "Clean the drip tray and the surrounding area",
        ],
      },
      {
        heading: "Reassemble and record",
        items: [
          "Reassemble with sanitized hands",
          "Restock product and check the dispensing nozzle",
          "Record who cleaned, the time, and any issues",
        ],
      },
    ],
    guide: [
      {
        heading: "Why a machine cleaning log matters",
        paragraphs: [
          "Soft-serve and froyo machines have parts that touch product every day: the nozzle, door, seals, beater and hopper. When teardown and sanitizing get skipped, residue builds up in places a quick wipe can't reach. A written log makes the job visible. It shows who did the clean, when it happened, and whether anything was worn or broken.",
          "The log is only as good as the habit behind it. Keep the checklist posted where the machine is cleaned, fill it in at the time of the clean rather than at the end of the night, and review it regularly so missed cleans get caught early.",
        ],
      },
      {
        heading: "Tips for using this checklist",
        paragraphs: [
          "Print a fresh copy for each cleaning day, or keep a clipboard next to the machine. Write down sanitizer test-strip results and any worn o-rings or seals, because those notes are what tell you when a part needs replacing.",
          "Adjust the steps to match your machine's manual. Heat-treatment machines, for example, may follow a different cleaning schedule than machines that are torn down daily. Your local health department's rules take priority over any template.",
        ],
      },
      {
        heading: "From paper checklist to verified taps",
        paragraphs: [
          "A signature proves someone wrote their name down. It doesn't prove they were at the machine. With Ch'rps, you stick an NFC tag on or next to the machine, and each cleaning task is completed by tapping the tag with the employee's phone. The record is timestamped and tied to the person who tapped, and you can require a photo of the cleaned nozzle for the steps that matter most.",
        ],
      },
    ],
    faqs: [
      {
        q: "How often should a soft-serve machine be cleaned?",
        a: "Follow your equipment manufacturer's instructions and your local health department's requirements. Cleaning frequency varies by machine type and local rules, so use those as the authority and adapt this checklist to match.",
      },
      {
        q: "Can I edit this checklist?",
        a: "Yes. It's a starting point. Add or remove steps so it matches your machine, your shop's routine and your local rules.",
      },
      {
        q: "How do I print it or save it as a PDF?",
        a: "Use the Print / Save as PDF button on this page, then choose your printer or \"Save as PDF\" in the print dialog.",
      },
    ],
  },
  {
    slug: "one-person-closing-checklist",
    seoTitle: "One-Person Closing Checklist for Shops (Free Printable)",
    title: "One-person closing checklist",
    description:
      "A closing checklist for shops where a single person locks up, covering cleaning, cold storage, cash and lock-up.",
    intro:
      "A closing checklist sized for a single closer. Adjust it to your shop, your equipment and your local rules.",
    sections: [
      {
        heading: "Front of house",
        items: [
          "Stop service and turn off the open sign",
          "Wipe counters, toppings bar and touchpoints",
          "Restock cups, lids and napkins for opening",
        ],
      },
      {
        heading: "Machines and equipment",
        items: [
          "Clean machines and dispensers per their cleaning list",
          "Cover and date toppings and prepared items",
          "Record freezer and cooler temperatures",
        ],
      },
      {
        heading: "Back of house",
        items: [
          "Wash, rinse and sanitize tools and prep surfaces",
          "Empty trash and take it out",
          "Sweep and mop; clean the restroom",
        ],
      },
      {
        heading: "Cash and lock-up",
        items: [
          "Count the till and make the cash drop",
          "Turn off equipment and lights that should be off",
          "Lock up, set the alarm, and note the time you left",
        ],
      },
    ],
    guide: [
      {
        heading: "Why one-person closes need a checklist",
        paragraphs: [
          "When one person closes, there's no second set of eyes. The closer is racing the clock, and the tasks nobody sees, like cleaning a machine or checking the walk-in temperature, are the easiest to skip. A short, ordered checklist turns the close into a routine instead of a memory test.",
          "Keep the list realistic for the time your closer actually has. A checklist that takes longer than the shift allows is the one most likely to get initialed without being done.",
        ],
      },
      {
        heading: "Tips for using this checklist",
        paragraphs: [
          "Group tasks by area, as this template does, so the closer moves through the shop once instead of doubling back. Put the machine and equipment cleaning early enough that there's time to do it properly.",
          "Have the closer fill in \"Completed by\", the date and the time before leaving, and keep finished sheets somewhere the owner or manager reviews them.",
        ],
      },
      {
        heading: "Know the close happened without checking cameras",
        paragraphs: [
          "Many owners end up watching security footage from home to see whether the closer did the job. With Ch'rps, each task on the closing list can be tied to an NFC tag at the station, so the closer taps to complete it. You see who did what and when, get an alert if a list is missed, and can pull the history into an export if an inspector asks.",
        ],
      },
    ],
    faqs: [
      {
        q: "What should a closing checklist include?",
        a: "Most shop closing lists cover front-of-house cleaning and restocking, machine and equipment cleaning, cold-storage temperatures, back-of-house cleaning, the cash count, and lock-up. Adjust it to your shop, equipment and local rules.",
      },
      {
        q: "Can I use this for a soda shop, coffee shop or restaurant?",
        a: "Yes. The sections are general on purpose. Swap in the equipment and tasks specific to your shop.",
      },
      {
        q: "How do I print it or save it as a PDF?",
        a: "Use the Print / Save as PDF button on this page, then choose your printer or \"Save as PDF\" in the print dialog.",
      },
    ],
  },
];

export function getResource(slug: string) {
  return RESOURCES.find((r) => r.slug === slug);
}
