import React, { useEffect, useRef, useState, memo } from "react";
import { motion, useReducedMotion, useInView } from "motion/react";
import { Doc, Section, Item, geometry } from "./model";

const unit = (n: number) => n / 3.9 + "cqw";
export const Face = memo(function Face({
  i,
  live = false,
  burn = true,
}: {
  i: Item;
  live?: boolean;
  burn?: boolean;
}) {
  const reduced = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!live || reduced || i.anim !== "Parallax") return;
    const node = ref.current!,
      root = node.closest(".story, .space")!;
    if (!root) return;
    function scroll() {
      node.style.translate =
        "0 " +
        Math.max(
          -35,
          Math.min(
            35,
            (root.getBoundingClientRect().top +
              root.clientHeight / 2 -
              node.parentElement!.getBoundingClientRect().top) *
              0.12,
          ),
        ) +
        "px";
    }
    root.addEventListener("scroll", scroll);
    return () => root.removeEventListener("scroll", scroll);
  }, [live, reduced, i.anim]);
  const a = live && !reduced ? i.anim : "None";
  const loop = [
    "Float",
    "Bounce",
    "Sway",
    "Glide",
    "Pendulum",
    "Pulse",
  ].includes(a);
  const sign = i.direction === "Reverse" ? -1 : 1;
  const from: any = (
    {
      Slide: { opacity: 0, y: 38 * sign },
      Zoom: { scale: 0.2, opacity: 0 },
      Spring: { scale: 0.1 },
      Fade: { opacity: 0 },
      Flip: { rotateY: 90 * sign },
      Envelope: { rotateX: -95 * sign },
      Stagger: { opacity: 0, y: 50 },
      Unfold: { opacity: 0, rotateX: 82, y: 24 },
      Typewriter: { clipPath: "inset(0 100% 0 0)" },
      Handwrite: { clipPath: "inset(0 100% 0 0)" },
    } as Record<string, any>
  )[a];
  const to: any = loop
    ? a === "Glide"
      ? { x: [-7, 8, -7], y: [7, -10, 7], rotate: [-3, 3, -3] }
      : a === "Pendulum"
        ? { rotate: [-7, 7, -7] }
        : a === "Pulse"
          ? { scale: [1, 1.06, 1] }
          : a === "Sway"
            ? { rotate: [-5 * sign, 5 * sign, -5 * sign] }
            : { y: [0, sign * (a === "Bounce" ? -5 : -10), 0] }
    : from
      ? Object.fromEntries(
          Object.keys(from).map((k) => [
            k,
            k === "opacity" || k === "scale"
              ? 1
              : k === "clipPath"
                ? "inset(0 0% 0 0)"
                : 0,
          ]),
        )
      : {};
  // Observe a stationary box. A fully clipped or edge-on layer can never
  // reach the intersection threshold if it observes its own animated bounds.
  const face = (
    <motion.div
      ref={ref}
      className="face"
      variants={{ before: from || {}, shown: to }}
      transition={{
        duration: i.duration || (loop ? 3 : 0.85),
        delay: i.delay ?? (a === "Stagger" ? 0.2 : 0),
        repeat: (i.repeat ?? loop) ? Infinity : 0,
        type: a === "Spring" ? "spring" : "tween",
        ease:
          a === "Typewriter"
            ? (v: number) => Math.floor(v * 30) / 30
            : ((i.ease || "easeInOut") as any),
      }}
      style={{
        transformOrigin: a === "Pendulum" ? "80% 0%" : undefined,
        fontFamily: i.font,
        fontSize: unit(i.size),
        letterSpacing: unit(i.space || 0),
        color: i.color,
      }}
    >
      {i.src ? (
        <div className={"picture " + i.frame}>
          <img
            draggable={false}
            alt={i.text}
            src={i.src}
            style={{
              objectPosition: (i.focus ?? 50) + "% 50%",
              transform: "scale(" + (i.crop || 1) + ")",
            }}
          />
          {burn &&
            i.candles &&
            [35, 43, 50, 58, 65].map((x) => (
              <em className="fire" key={x} style={{ left: x + "%" }} />
            ))}
        </div>
      ) : (
        <span>{i.text}</span>
      )}
    </motion.div>
  );
  if (!live || reduced || a === "None") return face;
  return (
    <motion.div
      style={{ width: "100%", height: "100%" }}
      initial="before"
      whileInView="shown"
      viewport={{ once: true, amount: 0.1 }}
    >
      {face}
    </motion.div>
  );
});
export function position(i: Item, desktop: boolean): React.CSSProperties {
  const { x, y, w, h, r } = geometry(i, desktop);
  return {
    position: "absolute",
    left: unit(x),
    top: unit(y),
    width: unit(w),
    height: unit(h),
    transform: "rotate(" + r + "deg)",
  };
}
export function Paper({
  section,
  t,
  children,
}: {
  section: Section;
  t: number;
  children: React.ReactNode;
}) {
  return (
    <div className={"paper theme" + t} style={{ backgroundColor: section.bg }}>
      <svg
        aria-hidden="true"
        className="inkCorners"
        viewBox="0 0 390 620"
        stroke={section.items.find((a) => !a.src)?.color || "#a35143"}
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      >
        <path
          pathLength="1"
          d="M12 70Q15 50 13 17Q42 15 68 17M378 550Q375 573 377 604Q346 606 322 603M350 16q8 2 9 12q1-9 11-11q-9-1-10-11q-2 9-10 10M32 597q-14-14-16-5q-1 7 16 15q17-10 13-17q-5-4-13 7"
        />
      </svg>
      {children}
    </div>
  );
}
function StoryPage({
  section: s,
  doc,
  wide,
  still,
  burn,
  reveals,
  trigger,
  turn,
}: {
  section: Section;
  doc: Doc;
  wide: boolean;
  still: boolean;
  burn: boolean;
  reveals: string[];
  trigger: (a: Item) => void;
  turn: string;
}) {
  const scene = useRef<HTMLDivElement>(null);
  const visible = useInView(scene, { margin: "100px 0px 100px 0px" });
  const [opened, open] = useState(false);
  const sealed = s.secret && !opened;
  return (
    <div
      ref={scene}
      className={
        "scene " + (turn === "Turn page" ? "turn" : turn ? "open" : "")
      }
      style={{ background: s.bg }}
    >
      <Paper section={s} t={doc.template}>
        {sealed ? (
          <button className="sealed" onClick={() => open(true)}>
            <span>Just for you</span>
            <span className="mailArt">
              <i>♡</i>
            </span>
            <span>Tap to open a secret note</span>
          </button>
        ) : (
          s.items.map((i, j) =>
            i.hidden && !reveals.includes(i.id) ? null : (
              <div key={i.id} style={position(i, wide)}>
                {!still && i.action && i.action !== "None" ? (
                  <button
                    className="hot"
                    aria-label={
                      i.text ||
                      (i.action === "Memory" ? "Keepsake " + j / 2 : i.action)
                    }
                    onClick={() => trigger(i)}
                  >
                    <Face i={i} live={visible} burn={burn} />
                  </button>
                ) : (
                  <Face i={i} live={!still && visible} burn={burn} />
                )}
              </div>
            ),
          )
        )}
        {s.secret && opened && (
          <button className="reseal" onClick={() => open(false)}>
            Seal again
          </button>
        )}
      </Paper>
    </div>
  );
}
export function Story({
  doc,
  wide = false,
  still = false,
  startPage = 0,
}: {
  doc: Doc;
  wide?: boolean;
  still?: boolean;
  startPage?: number;
}) {
  const root = useRef<HTMLDivElement>(null),
    music = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    const container = root.current;
    const scene = container?.children[startPage] as HTMLElement | undefined;
    if (container && scene && startPage) container.scrollTop = scene.offsetTop;
  }, [startPage]);
  const [reveals, set] = useState<string[]>([]),
    [burn, light] = useState(true),
    [popup, say] = useState(""),
    [burst, fire] = useState(""),
    [playing, play] = useState(false),
    [turnIndex, setTurnIndex] = useState(-1),
    [turn, flip] = useState("");
  function audio() {
    const a = music.current;
    if (!a) return say("No music has been added.");
    if (a.paused) a.play().catch(() => say("Unable to play this audio."));
    else a.pause();
  }
  function trigger(i: Item, n: number) {
    const a = i.action;
    function go(index: number) {
      root.current?.children[index]?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
    }
    if (a === "Play music") audio();
    if (a === "Next section") go(n + 1);
    if (a === "Scroll to") go(doc.sections.findIndex((s) => s.id === i.target));
    if (a === "Open letter" || a === "Turn page") {
      setTurnIndex(n);
      flip(a);
      setTimeout(() => {
        go(n + 1);
        flip("");
      }, 500);
    }
    if (a === "Reveal element" && i.target) set((prev) => [...prev, i.target!]);
    if (a === "Memory") say(i.target || "♡");
    if (a === "Talk") say("Thank you. I’m ready to listen. ♡");
    if (a === "Space") say("Take all the time you need. ♡");
    if (a === "Blow candles") light(false);
    if (
      ["Confetti", "Hearts", "Sparkles", "Petals", "Blow candles"].includes(
        a || "",
      )
    ) {
      fire(a!);
      setTimeout(() => fire(""), 3000);
    }
  }
  return (
    <div className="storyFrame" style={{ background: doc.sections[0].bg }}>
      <div ref={root} className={"story " + (wide ? "wide" : "")}>
        {doc.sections.slice(0, still ? 1 : undefined).map((s, n) => (
          <StoryPage
            key={s.id}
            section={s}
            doc={doc}
            wide={wide}
            still={still}
            burn={burn}
            reveals={reveals}
            trigger={(i) => trigger(i, n)}
            turn={turnIndex === n ? turn : ""}
          />
        ))}
      </div>
      {doc.music && !still && (
        <>
          <audio
            ref={music}
            loop
            src={doc.music}
            onPause={() => play(false)}
            onPlay={() => play(true)}
          />
          <button className="music" onClick={audio}>
            {playing ? "Ⅱ" : "♫"}
          </button>
        </>
      )}
      {popup && (
        <button className="memory" onClick={() => say("")}>
          {popup}
          <small>Tap to close</small>
        </button>
      )}
      {burst && (
        <div className="particles">
          {Array.from({ length: 48 }, (_, i) => (
            <b
              key={i}
              style={{
                left: ((i * 37) % 100) + "%",
                color: ["#f44", "#ffac41", "#ed779b", "#72afac"][i % 4],
                animationDelay: (i % 11) * 0.08 + "s",
              }}
            >
              {burst === "Hearts"
                ? "♥"
                : burst === "Petals"
                  ? "❀"
                  : burst === "Sparkles"
                    ? "✦"
                    : "▪"}
            </b>
          ))}
        </div>
      )}
    </div>
  );
}
