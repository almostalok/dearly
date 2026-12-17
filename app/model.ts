export const catalog = [
  [
    "Make a Wish",
    "Birthday",
    "Scrapbook",
    "Confetti",
    "#ffdfdf",
    "#ac2039",
    "Happy Birthday,",
    "Sofia!",
    "Close your eyes and make a wish",
    "I hope this year brings you slow mornings, big adventures and a thousand reasons to laugh.",
  ],
  [
    "Us, Always",
    "Anniversary",
    "Scrapbook",
    "Timeline",
    "#f6eedc",
    "#783027",
    "Us, Always",
    "Ava & Noah",
    "Our little love story",
    "I still remember the way you looked at me across that tiny table. I’d choose that first date all over again.",
  ],
  [
    "Can We Talk?",
    "Apology",
    "Romantic",
    "Letter",
    "#fce9e2",
    "#9e3145",
    "Can we talk?",
    "Dear Mia,",
    "A little letter for you",
    "I’m sorry I didn’t listen. You deserved my attention. I’ll give you space and I’m here whenever you’re ready.",
  ],
  [
    "Birthday Gazette",
    "Birthday",
    "Vintage",
    "Page flip",
    "#f1ebdc",
    "#26221c",
    "Birthday Gazette",
    "Emma turns 24!",
    "SPECIAL EDITION    •    VOL. 24",
    "Today’s top story — the world’s best friend is celebrating another trip around the sun.",
  ],
  [
    "Our Little Universe",
    "Anniversary",
    "Cinematic",
    "Constellation",
    "#191b40",
    "#fff1ca",
    "Our Little Universe",
    "Luna & Leo",
    "Every star holds a memory",
    "Of all the places in the universe, my favorite is still next to you.",
  ],
  [
    "One More Chance",
    "Apology",
    "Playful",
    "Choices",
    "#fceabf",
    "#84453d",
    "One more chance?",
    "Hey, Jamie",
    "I owe you a real apology",
    "I’m sorry for what I said. I was wrong, and I want to do better. Would you like to talk about it?",
  ],
];
export type Box = { x: number; y: number; w: number; h: number; r: number };
export type Item = Box & {
  id: string;
  text: string;
  src?: string;
  candles?: boolean;
  font: string;
  size: number;
  color: string;
  space?: number;
  frame?: string;
  crop?: number;
  focus?: number;
  anim: string;
  delay?: number;
  duration?: number;
  ease?: string;
  repeat?: boolean;
  direction?: string;
  action?: string;
  target?: string;
  hidden?: boolean;
  locked?: boolean;
  group?: string;
  desktop?: Box;
};
export type Section = { id: string; bg: string; items: Item[] };
export type Doc = {
  version: 1;
  id: string;
  name: string;
  template: number;
  sections: Section[];
  music?: string;
  updated: number;
};
export const uid = () => crypto.randomUUID();
export const fonts = [
  "Instrument",
  "Hand",
  "Sans",
  "Display",
  "Georgia",
  "monospace",
];
export const animations = [
  "None",
  "Fade",
  "Slide",
  "Zoom",
  "Spring",
  "Float",
  "Bounce",
  "Sway",
  "Typewriter",
  "Handwrite",
  "Parallax",
  "Stagger",
  "Flip",
  "Envelope",
];
export const actions = [
  "None",
  "Next section",
  "Scroll to",
  "Reveal element",
  "Open letter",
  "Play music",
  "Confetti",
  "Hearts",
  "Sparkles",
  "Petals",
  "Blow candles",
  "Turn page",
  "Memory",
  "Talk",
  "Space",
];
export const art = (i: number) => "/a" + i + ".webp";
export function item(
  text: string,
  y: number,
  size: number,
  color: string,
  font = "Instrument",
  anim = "Slide",
  x = 15,
  w = 360,
  h = size * 1.35,
  r = 0,
): Item {
  return { id: uid(), text, x, y, w, h, r, font, size, color, anim };
}
export function pic(
  n: number,
  x: number,
  y: number,
  w: number,
  h = w,
  r = 0,
  frame = "Fit",
  anim = "Float",
): Item {
  return {
    ...item("", y, 16, "#331a18", "Sans", anim, x, w, h, r),
    src: art(n),
    candles: n === 7,
    frame,
  };
}
export function createDoc(t: number): Doc {
  const [name, , , , bg, c, title, who, subtitle, message] = catalog[t];
  const tx = (s: string, y: number, z: number, f = "Instrument", a = "Slide") =>
    item(s, y, z, c, f, a);
  const button = (text: string, action: string, y = 518) => ({
    ...tx(text, y, 24, "Hand", "Bounce"),
    action,
  });
  const hero: Item[][] = [
    [
      tx(title, 62, 54),
      tx(who, 120, 66, "Hand", "Handwrite"),
      pic(4, 10, 9, 91, 75, -12),
      pic(11, 299, 117, 75),
      {
        ...pic(7, 65, 223, 260, 242, 0, "Fit", "Spring"),
        action: "Blow candles",
      },
      button("Blow out the candles ♡", "Blow candles"),
      tx(subtitle, 561, 15, "Sans"),
    ],
    [
      tx(title, 47, 82, "Instrument", "Handwrite"),
      tx(who, 149, 32, "Hand"),
      pic(1, 76, 221, 238, 242, -7, "Polaroid", "Parallax"),
      pic(10, 248, 298, 117, 207, 13),
      pic(5, 35, 185, 83),
      button(subtitle + " ↓", "Next section"),
    ],
    [
      tx(subtitle, 70, 28, "Hand"),
      tx(title, 110, 68),
      {
        ...pic(8, 45, 222, 300, 230, -5, "Fit", "Envelope"),
        action: "Open letter",
      },
      pic(10, 259, 336, 84, 146, 28),
      button("Tap to open ♡", "Open letter"),
    ],
    [
      tx(subtitle, 31, 15, "monospace"),
      tx(title, 70, 38, "Display"),
      tx("━━━━━━━━━━━━━━━━━━", 138, 19),
      { ...pic(2, 27, 178, 336, 259, 0, "Cover", "Flip"), action: "Turn page" },
      tx(who, 449, 39, "Display"),
      button("Turn the page →", "Turn page", 542),
    ],
    [
      tx(title, 67, 49),
      tx(who, 143, 32, "Hand"),
      ...[0, 1, 2].map((i) => ({
        ...item(
          "✦",
          [290, 210, 319][i],
          60,
          c,
          "Instrument",
          "Float",
          37 + i * 120,
          75,
          81,
        ),
        action: "Memory",
        target: [
          "Our first coffee",
          "That summer by the sea",
          "Our first home",
        ][i],
        delay: i * 0.3,
      })),
      tx(subtitle, 443, 25, "Hand"),
      button("Read our story ↓", "Next section"),
    ],
    [
      tx(who, 52, 34, "Hand"),
      tx(title, 109, 34, "Display"),
      pic(9, 69, 203, 252, 253, 0, "Fit", "Sway"),
      pic(6, 260, 163, 70),
      button("Read my note ↓", "Next section"),
    ],
  ];
  const section = (items: Item[]): Section => ({ id: uid(), bg, items });
  const note = section([
    tx(
      t === 2
        ? who
        : t === 1
          ? "01   /   The beginning"
          : t === 3
            ? "In the spotlight"
            : "For you,",
      44,
      39,
      "Hand",
      "Handwrite",
    ),
    pic(
      [0, 3, 3, 0, 1, 9][t],
      86,
      119,
      218,
      198,
      4,
      t === 5 ? "Fit" : "Polaroid",
      t === 3 ? "Flip" : "Stagger",
    ),
    { ...tx(message, 345, 22, "Instrument", "Fade"), x: 36, w: 318, h: 144 },
    ...(t === 5
      ? [
          button("Let’s talk", "Talk", 501),
          button("I need some space", "Space", 554),
        ]
      : [button("More memories ↓", "Next section", 545)]),
  ]);
  const last = section([
    tx(t === 1 ? "02   /   Here we are" : "Little moments", 41, 41, "Hand"),
    pic(
      t === 0 || t === 3 ? 2 : 1,
      28,
      145,
      202,
      229,
      -9,
      "Polaroid",
      "Stagger",
    ),
    {
      ...pic(
        t === 0 || t === 3 ? 0 : 3,
        160,
        260,
        197,
        213,
        9,
        "Polaroid",
        "Stagger",
      ),
      delay: 0.35,
    },
    pic(5, 246, 106, 85),
    button(
      t === 0 || t === 3
        ? "Happy birthday! ♡"
        : t === 2 || t === 5
          ? "Thank you for reading ♡"
          : "Here’s to forever ♡",
      "Hearts",
      524,
    ),
  ]);
  return {
    version: 1,
    id: uid(),
    name,
    template: t,
    updated: Date.now(),
    sections: [section(hero[t]), note, last],
  };
}
export function geometry(i: Item, desktop: boolean): Box {
  const { x, y, w, h, r } = (desktop && i.desktop) || i;
  return { x, y, w, h, r };
}
export function copyItems(items: Item[], offset = 0) {
  const ids = new Map<string, string>();
  for (const i of items) {
    ids.set(i.id, uid());
    if (i.group) ids.set(i.group, uid());
  }
  return items.map((i) => ({
    ...i,
    id: ids.get(i.id)!,
    group: i.group && ids.get(i.group),
    target: i.target && (ids.get(i.target) || i.target),
    x: i.x + offset,
    y: i.y + offset,
  }));
}
