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

  {
    slug: "frozen-yogurt-shop-opening-closing-checklist",
    seoTitle: "Frozen Yogurt Shop Opening & Closing Checklist (Free Printable)",
    title: "Frozen yogurt shop opening & closing checklist",
    description:
      "A free printable opening and closing checklist for frozen yogurt and self-serve froyo shops, covering machine sanitation, topping bar temps, scales and lockup.",
    intro:
      "A starting-point checklist for opening and closing a frozen yogurt or self-serve froyo shop. Adjust it to your machines, your menu and your local health department's requirements — this is a template, not a substitute for either.",
    sections: [
      {
        heading: "Opening: before the doors open",
        items: [
          "Unlock, turn off the alarm and walk the shop for anything out of place",
          "Wash hands and put on clean gloves before handling product or utensils",
          "Check that machines finished their overnight cycle (heat treatment or cleaning) as your procedure requires",
          "Check the dispensing nozzles, doors and drip trays are clean and assembled correctly",
          "Confirm sanitizer concentration with a test strip and set up sanitizer buckets",
        ],
      },
      {
        heading: "Opening: machines and product",
        items: [
          "Fill hoppers with fresh mix and check mix dates",
          "Rotate older product to the front in back-of-house storage",
          "Draw a small amount from each flavor and check taste and texture",
          "Log freezer, walk-in and reach-in temperatures",
        ],
      },
      {
        heading: "Opening: topping bar and self-serve area",
        items: [
          "Set out toppings, check dates, and cover or refrigerate anything that needs it",
          "Log cold topping temperatures and check heated toppings are holding hot",
          "Clean and check sneeze guards",
          "Restock cups, spoons, napkins and serving utensils; keep utensils stored handles-up",
          "Check scales are level, clean and reading zero (calibrate per your procedure)",
          "Wipe self-serve handles, touchscreens and the scale area",
        ],
      },
      {
        heading: "Opening: front of house",
        items: [
          "Count the till and confirm the starting cash",
          "Sweep and mop floors, check the restroom, and turn on the open sign",
        ],
      },
      {
        heading: "Closing: topping bar and self-serve area",
        items: [
          "Cover, date and store toppings; discard anything past its holding time",
          "Wash, rinse and sanitize topping containers, spoons and the bar surface",
          "Clean sneeze guards, scales and the checkout counter",
        ],
      },
      {
        heading: "Closing: machines",
        items: [
          "Start the machine cleaning or heat-treatment cycle per the manufacturer's instructions",
          "For teardown days: disassemble, wash, rinse and sanitize parts, then reassemble with sanitized hands",
          "Clean drip trays, machine exteriors and the floor around the machines",
          "Note any worn seals, o-rings or parts that need replacing",
        ],
      },
      {
        heading: "Closing: back of house and lockup",
        items: [
          "Wash, rinse and sanitize utensils, sinks and prep surfaces",
          "Log freezer and walk-in temperatures",
          "Empty trash, sweep and mop, and clean the restroom",
          "Count the till and make the cash drop",
          "Turn off equipment and lights that should be off, lock up and set the alarm",
          "Record who closed, the time, and any issues",
        ],
      },
    ],
    guide: [
      {
        heading: "Why froyo shops need separate opening and closing lists",
        paragraphs: [
          "A self-serve shop has two kinds of risk. The machines need regular cleaning or heat treatment, and the topping bar and self-serve area are handled by customers all day. Splitting the work into an opening list and a closing list makes it clear what has to be ready before customers arrive and what has to be finished before the closer leaves.",
          "Self-serve also means customers touch handles, scales and serving areas. Building quick wipe-downs into the opening list, and repeating them during the day if your routine calls for it, keeps those touchpoints from being forgotten.",
        ],
      },
      {
        heading: "Tips for using this checklist",
        paragraphs: [
          "Match the machine steps to your equipment. Some machines run an automatic heat-treatment cycle and are torn down on a set schedule; others are disassembled and cleaned daily. Your manufacturer's instructions and local health code decide which applies.",
          "Write down temperature readings and sanitizer test results rather than just checking a box. The numbers are what tell you when something is drifting.",
        ],
      },
      {
        heading: "Where to place NFC tags in a froyo shop",
        paragraphs: [
          "Put a tag where each group of tasks actually happens, so a tap means the person was standing there. Common spots are on or beside each soft-serve or froyo machine for machine checks and cleaning, at the topping bar for topping and sneeze-guard checks, near the scales or checkout for opening setup, on the walk-in or freezer door for temperature logs, and by the back door or alarm panel for lockup.",
          "With Ch'rps, each task is completed by tapping the tag at that station with the employee's phone. The record shows who tapped, where and when, and you can require a photo for steps like a cleaned nozzle or a stocked topping bar.",
        ],
      },
    ],
    faqs: [
      {
        q: "How often should frozen yogurt machines be cleaned?",
        a: "It depends on the machine and your local health department. Some machines use a heat-treatment cycle between tear-down cleanings, while others are cleaned daily. Follow the manufacturer's instructions and your local rules.",
      },
      {
        q: "What temperatures should I log?",
        a: "Log the cold-storage units and cold toppings your shop uses, such as freezers, the walk-in and refrigerated toppings, plus heated toppings where relevant. Use the limits set by your local health code.",
      },
      {
        q: "Can I split this into separate opening and closing sheets?",
        a: "Yes. Print the opening sections and closing sections separately if different people handle each shift.",
      },
      {
        q: "How do I print it or save it as a PDF?",
        a: "Use the Print / Save as PDF button on this page, then choose your printer or \"Save as PDF\" in the print dialog.",
      },
    ],
  },
  {
    slug: "soda-shop-opening-closing-checklist",
    seoTitle: "Soda Shop & Dirty Soda Opening and Closing Checklist (Free Printable)",
    title: "Soda shop & dirty soda opening & closing checklist",
    description:
      "A free printable opening and closing checklist for soda shops and dirty soda stands, covering ice machines, syrup pumps, flavor rails, dairy temps and cash counts.",
    intro:
      "A starting-point checklist for opening and closing a soda shop, dirty soda stand or drive-thru drink window. Adjust it to your menu, equipment and local health department's requirements.",
    sections: [
      {
        heading: "Opening: ice and cold storage",
        items: [
          "Check the ice machine and ice bin are clean, and scoop ice with a stored, handled scoop",
          "Log refrigerator and cooler temperatures",
          "Check cream, milk and other dairy are cold, dated and within their use-by dates",
          "Restock canned and bottled drinks; rotate older stock forward",
        ],
      },
      {
        heading: "Opening: drink station setup",
        items: [
          "Check syrups, purees, sauces and flavorings are stocked, labeled and dated",
          "Test syrup and sauce pumps for smooth dispensing",
          "Fill and organize the flavor rail and garnish station",
          "Wipe down the drink station, counters and windowsill",
          "Restock cups, lids, straws and napkins",
        ],
      },
      {
        heading: "Opening: window and front of house",
        items: [
          "Count the till and confirm the starting cash; check card readers and the POS are working",
          "Set up the drive-thru or pickup window: menu board, headset or order screen",
          "Sweep floors, check the restroom, and turn on the open sign",
        ],
      },
      {
        heading: "During the day (optional checks)",
        items: [
          "Wipe pumps, flavor rail and counters between rushes",
          "Refill ice, cups, lids and syrups before they run out",
          "Check dairy on the counter or rail is still cold",
        ],
      },
      {
        heading: "Closing: drink station",
        items: [
          "Flush or clean syrup, sauce and puree pumps and lines per your procedure",
          "Wipe and sanitize pumps, the flavor rail, garnish containers and counters",
          "Cover, date and refrigerate creamers, dairy and perishable garnishes",
          "Wash, rinse and sanitize utensils, shakers and blending equipment",
        ],
      },
      {
        heading: "Closing: ice, cleaning and lockup",
        items: [
          "Empty and clean the ice bin if your schedule calls for it; clean the ice scoop",
          "Log refrigerator and cooler temperatures",
          "Empty trash, sweep and mop, and clean the restroom",
          "Restock cups, lids, straws and syrups for opening",
          "Count the till and make the cash drop",
          "Turn off equipment and lights that should be off, lock the window, lock up and set the alarm",
          "Record who closed, the time, and any issues",
        ],
      },
    ],
    guide: [
      {
        heading: "Why soda shops need their own checklist",
        paragraphs: [
          "Soda shops and dirty soda stands look simple, but the drink station has a lot of small parts: syrup pumps, flavor rails, garnish bins, ice scoops and dairy creamers. Sticky residue builds up on pumps and rails quickly, and dairy left out too long is a food-safety problem.",
          "Drive-thru and window service adds another wrinkle: one or two people often run the whole shift, so opening and closing tasks can get rushed. A short, ordered list keeps the routine consistent from shift to shift.",
        ],
      },
      {
        heading: "Tips for using this checklist",
        paragraphs: [
          "Follow your syrup and pump suppliers' cleaning instructions, and your ice machine manufacturer's cleaning schedule. Put the cleaning frequency on the checklist itself so nobody has to remember it.",
          "Keep dairy temperature checks on the list even on slow days. Write the reading down, not just a check mark.",
        ],
      },
      {
        heading: "Where to place NFC tags in a soda shop",
        paragraphs: [
          "Place tags at the stations where the work happens: at the drink station or flavor rail for pump and rail cleaning, on or beside the ice machine for ice checks, on the refrigerator door for dairy and temperature logs, at the drive-thru or pickup window for window prep, and by the back door or alarm panel for lockup.",
          "With Ch'rps, staff complete each task by tapping the tag at that station with their phone. You get a timestamped record of who did what, and managers can be alerted when a list is missed.",
        ],
      },
    ],
    faqs: [
      {
        q: "How often should syrup pumps and lines be cleaned?",
        a: "Follow the cleaning instructions from your syrup, sauce and pump suppliers and your local health department. Put your shop's schedule directly on the checklist.",
      },
      {
        q: "What should be checked on the ice machine?",
        a: "Check that the bin and scoop are clean, ice is handled with a scoop rather than cups or hands, and the machine is cleaned on the manufacturer's schedule.",
      },
      {
        q: "Can this work for a drive-thru coffee stand too?",
        a: "Yes, with changes. See the coffee shop opening and closing checklist for espresso-specific steps.",
      },
      {
        q: "How do I print it or save it as a PDF?",
        a: "Use the Print / Save as PDF button on this page, then choose your printer or \"Save as PDF\" in the print dialog.",
      },
    ],
  },
  {
    slug: "ice-cream-shop-cleaning-closing-checklist",
    seoTitle: "Ice Cream Shop Cleaning & Closing Checklist (Free Printable)",
    title: "Ice cream shop cleaning & closing checklist",
    description:
      "A free printable cleaning and closing checklist for ice cream shops, covering dipping cabinet temps and frost, scoop wells, waffle cones, blenders and lockup.",
    intro:
      "A starting-point checklist for cleaning and closing a scooped ice cream shop. Adjust it to your equipment, your menu and your local health department's requirements.",
    sections: [
      {
        heading: "Dipping cabinet and product",
        items: [
          "Check the dipping cabinet temperature and log it",
          "Check for heavy frost buildup on lids, edges and product",
          "Cover or lid flavors for overnight storage per your procedure",
          "Check back-stock in the storage freezer; rotate older product forward",
          "Discard product that is past its use-by date or has been compromised",
        ],
      },
      {
        heading: "Scoop wells and utensils",
        items: [
          "Empty, wash, rinse and sanitize scoop wells, or change the water on schedule",
          "Wash, rinse and sanitize scoops, spades and spatulas",
          "Store clean utensils in a clean, protected spot",
        ],
      },
      {
        heading: "Waffle cone and topping stations",
        items: [
          "Turn off and clean the waffle cone baker or iron per the manufacturer's instructions",
          "Store cones and wafers sealed and dry",
          "Cover, date and store toppings; wash and sanitize topping containers and utensils",
        ],
      },
      {
        heading: "Milkshake and blender station",
        items: [
          "Disassemble blenders and milkshake equipment as required",
          "Wash, rinse and sanitize blender jars, blades, mixing cups and spindles",
          "Clean and sanitize the milkshake machine or soft-serve unit if you use one, per its cleaning schedule",
          "Wipe down the station, counters and surrounding walls",
        ],
      },
      {
        heading: "Front of house and deep clean",
        items: [
          "Wipe tables, chairs and the service counter",
          "Clean the glass on display cabinets and windows",
          "Restock cups, cones, spoons and napkins for opening",
          "Empty trash, sweep and mop floors, and clean the restroom",
        ],
      },
      {
        heading: "Cash and lockup",
        items: [
          "Log storage freezer and walk-in temperatures",
          "Count the till and make the cash drop",
          "Turn off equipment and lights that should be off, lock up and set the alarm",
          "Record who closed, the time, and any issues",
        ],
      },
    ],
    guide: [
      {
        heading: "Why ice cream shops need a cleaning-focused close",
        paragraphs: [
          "Scooped ice cream shops share equipment all day: scoops sit in wells, blenders mix dairy drinks, and cone irons bake batter. Dairy residue on any of these is a cleaning and food-safety concern, and it builds up fast during busy evenings.",
          "A closing checklist that groups tasks by station helps the closer finish each area completely before moving on, instead of circling back and missing something.",
        ],
      },
      {
        heading: "Tips for using this checklist",
        paragraphs: [
          "Note frost buildup and cabinet temperatures on the sheet. Repeated frost or drifting temperatures can point to a door seal or equipment problem worth fixing early.",
          "Put deep-clean tasks that aren't done every night, like a full dipping cabinet defrost, on their own schedule and note it on the checklist.",
        ],
      },
      {
        heading: "Where to place NFC tags in an ice cream shop",
        paragraphs: [
          "Good tag locations follow the stations: on or beside the dipping cabinet for temperature and frost checks, at the scoop well for well sanitation, at the waffle cone station, at the milkshake and blender station, on the storage freezer or walk-in door for temperature logs, and by the back door or alarm panel for lockup.",
          "With Ch'rps, each task is completed by tapping the tag at that station with the employee's phone, so the record shows who did it, where and when.",
        ],
      },
    ],
    faqs: [
      {
        q: "How often should scoop wells be cleaned?",
        a: "Follow your local health department's requirements and your shop's procedure. Many shops change scoop well water regularly through the day and wash and sanitize wells at closing.",
      },
      {
        q: "Should I track dipping cabinet frost?",
        a: "It's useful. Heavy frost can make service harder and may signal a door, lid or seal issue. Noting it on the closing checklist helps you catch problems early.",
      },
      {
        q: "Can I use this with the soft-serve machine cleaning checklist?",
        a: "Yes. If your shop also runs soft-serve machines, pair this list with the soft-serve machine cleaning checklist.",
      },
      {
        q: "How do I print it or save it as a PDF?",
        a: "Use the Print / Save as PDF button on this page, then choose your printer or \"Save as PDF\" in the print dialog.",
      },
    ],
  },
  {
    slug: "coffee-shop-opening-closing-checklist",
    seoTitle: "Coffee Shop Opening & Closing Checklist (Free Printable)",
    title: "Coffee shop opening & closing checklist",
    description:
      "A free printable opening and closing checklist for coffee shops and espresso stands, covering group head backflush, steam wands, grinders, milk temps and the pastry case.",
    intro:
      "A starting-point checklist for opening and closing a coffee shop, café or drive-thru espresso stand. Adjust it to your equipment, your menu and your local health department's requirements.",
    sections: [
      {
        heading: "Opening: espresso and brewing",
        items: [
          "Turn on the espresso machine and let it reach temperature",
          "Rinse group heads and portafilters; check shots for taste and timing",
          "Purge steam wands and wipe them with a clean cloth",
          "Check grinders: empty or top up hoppers, check grind setting and dose",
          "Brew drip coffee and check batch times and holding",
          "Set out clean pitchers, tampers and bar tools",
        ],
      },
      {
        heading: "Opening: cold storage and food",
        items: [
          "Log refrigerator and milk fridge temperatures",
          "Check milk, creamers and alternative milks are dated and in date",
          "Stock the pastry case and check dates and labels",
          "Restock syrups, sauces and toppings; check pumps are clean",
        ],
      },
      {
        heading: "Opening: front of house",
        items: [
          "Count the till and confirm the starting cash; check the POS and card readers",
          "Restock cups, lids, sleeves, stirrers and napkins",
          "Set up the condiment bar and wipe tables",
          "Check the restroom, sweep floors, and turn on the open sign",
        ],
      },
      {
        heading: "Closing: espresso and brewing breakdown",
        items: [
          "Backflush group heads with cleaner on cleaning days, then rinse, per your procedure",
          "Soak portafilters and baskets in cleaner as scheduled",
          "Purge and wipe steam wands; clear steam wand tips",
          "Empty and brush out grinders; wipe hoppers",
          "Clean drip trays, knock boxes and the machine exterior",
          "Clean drip brewers, airpots and batch brewers",
        ],
      },
      {
        heading: "Closing: food, cleaning and lockup",
        items: [
          "Store or discard pastries per your procedure; clean the pastry case",
          "Log refrigerator temperatures; store milk and dairy properly",
          "Wash, rinse and sanitize pitchers, utensils and sinks",
          "Restock cups, lids and supplies for opening",
          "Empty trash, sweep and mop, and clean the restroom",
          "Count the till and make the cash drop",
          "Turn off equipment and lights that should be off, lock up and set the alarm",
          "Record who closed, the time, and any issues",
        ],
      },
    ],
    guide: [
      {
        heading: "Why coffee shops benefit from opening and closing lists",
        paragraphs: [
          "Espresso equipment needs daily care. Group heads, portafilters and steam wands collect coffee oils and milk residue, and grinders collect grounds. When cleaning slips, drink quality and equipment life both suffer.",
          "Opening lists matter just as much. Dialing in grinders, checking milk temperatures and stocking the pastry case before the morning rush keeps the first customers from waiting on setup.",
        ],
      },
      {
        heading: "Tips for using this checklist",
        paragraphs: [
          "Write your backflush and grinder-cleaning schedule on the checklist so the closer knows whether tonight is a cleaning night.",
          "If you run a drive-thru stand with a small crew, keep the list short enough to finish in the time the shift allows, and put the most important cleaning steps first.",
        ],
      },
      {
        heading: "Where to place NFC tags in a coffee shop",
        paragraphs: [
          "Place tags at the espresso machine for opening checks and closing backflush, at the grinder station, on the milk fridge door for temperature logs, at the pastry case, and by the back door or alarm panel for lockup. In a drive-thru stand, a tag near the window can cover window prep.",
          "With Ch'rps, each task is completed by tapping the tag at that station with the employee's phone. The record is timestamped and tied to the person who tapped.",
        ],
      },
    ],
    faqs: [
      {
        q: "How often should espresso group heads be backflushed with cleaner?",
        a: "Follow your espresso machine manufacturer's instructions and your shop's routine. Many shops rinse daily and backflush with cleaner on a regular schedule. Put your schedule on the checklist.",
      },
      {
        q: "Should steam wands be wiped after every drink?",
        a: "Purging and wiping the steam wand after each use is a common barista practice. The closing list covers the end-of-day purge and cleaning.",
      },
      {
        q: "Can I use this for a drive-thru coffee stand?",
        a: "Yes. Adjust the front-of-house steps for window service and a smaller crew.",
      },
      {
        q: "How do I print it or save it as a PDF?",
        a: "Use the Print / Save as PDF button on this page, then choose your printer or \"Save as PDF\" in the print dialog.",
      },
    ],
  },
  {
    slug: "bakery-treat-shop-closing-checklist",
    seoTitle: "Bakery & Treat Shop Closing Checklist (Free Printable)",
    title: "Bakery & treat shop closing checklist",
    description:
      "A free printable closing checklist for bakeries, cookie shops and treat shops, covering oven and proofer shutdown, display case sanitation, allergen wipe-downs and lockup.",
    intro:
      "A starting-point closing checklist for bakeries, cookie shops and treat shops. Adjust it to your equipment, your menu and your local health department's requirements.",
    sections: [
      {
        heading: "Ovens and proofers",
        items: [
          "Turn off ovens, proofers and warmers that should be off, per your shutdown procedure",
          "Remove crumbs and debris from ovens and trays once cool enough to clean safely",
          "Clean and dry proofer interiors as scheduled",
          "Check gas, electrical and ventilation equipment is in its safe overnight state",
        ],
      },
      {
        heading: "Display cases and prep tables",
        items: [
          "Remove remaining product from display cases; store, donate or discard per your procedure",
          "Wash, rinse and sanitize display case shelves, trays and glass",
          "Wash, rinse and sanitize prep tables, benches and cutting surfaces",
          "Wash and sanitize mixing bowls, utensils and sheet pans, or run them through the dishwasher",
        ],
      },
      {
        heading: "Allergen control",
        items: [
          "Wipe down surfaces used for allergen-containing products with clean, sanitized cloths",
          "Store allergen ingredients sealed and labeled, separate from other ingredients",
          "Check allergen labels on stored and prepped items",
        ],
      },
      {
        heading: "Leftovers and par counts",
        items: [
          "Count leftover product and record it",
          "Update the par sheet for ingredients and supplies, and note anything below par",
          "Label and date stored dough, fillings and prepped items",
        ],
      },
      {
        heading: "Cold storage, cleaning and lockup",
        items: [
          "Log walk-in, refrigerator and freezer temperatures",
          "Empty trash, sweep and mop floors, and clean the restroom",
          "Restock packaging, bags and boxes for opening",
          "Count the till and make the cash drop",
          "Turn off lights and equipment that should be off, lock up and set the alarm",
          "Record who closed, the time, and any issues",
        ],
      },
    ],
    guide: [
      {
        heading: "Why bakeries need a thorough close",
        paragraphs: [
          "Bakeries and treat shops run hot equipment, handle flour and allergens, and often prep for the next morning at closing. A missed shutdown, an unsanitized prep table or an unrecorded low ingredient can turn into a safety issue or a delayed opening.",
          "Adding leftover and par counts to the closing list connects the close to the next day's prep, so the opener knows what is on hand.",
        ],
      },
      {
        heading: "Tips for using this checklist",
        paragraphs: [
          "Put your allergen procedure on the list in the words your team uses. If you keep separate tools or color-coded cloths for allergen cleaning, say so.",
          "Record par counts as numbers so you can see trends, not just whether the count happened.",
        ],
      },
      {
        heading: "Where to place NFC tags in a bakery or treat shop",
        paragraphs: [
          "Good tag spots are near the ovens or proofer for shutdown checks, at the prep tables for sanitation and allergen wipe-downs, at the display case, on the walk-in door for temperature logs, at the dry storage or ingredient area for par counts, and by the back door or alarm panel for lockup.",
          "With Ch'rps, each task is completed by tapping the tag at that station with the employee's phone. Par Sheet tracking can also record counts against par levels and flag low items.",
        ],
      },
    ],
    faqs: [
      {
        q: "What should a bakery closing checklist include?",
        a: "Most bakery closing lists cover oven and proofer shutdown, display case and prep table sanitation, allergen cleaning, leftover and ingredient counts, cold-storage temperatures, cash and lockup.",
      },
      {
        q: "How should allergen cleaning be handled?",
        a: "Follow your shop's allergen control procedure and local requirements. The checklist is a reminder to do the wipe-down and label checks, not a replacement for your procedure.",
      },
      {
        q: "What is a par sheet?",
        a: "A par sheet lists the amount of each ingredient or supply you want on hand. Counting against par at closing shows what needs to be ordered or prepped.",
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
