"use client";
import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "motion/react";
import {
  ArrowRight,
  Heart,
  Smartphone,
  Monitor,
  SlidersHorizontal,
  X,
  FolderHeart,
  Plus,
  Play,
  ArrowUpRight,
  CakeSlice,
  LayoutGrid,
  Mail,
  Sparkles,
  Menu,
  PenLine,
  Copy,
  Trash2,
} from "lucide-react";
import { createDoc, Doc, art, uid, catalog } from "./model";
import { Story } from "./render";
import { useBook, persist, drafts, erase } from "./store";
import { Account, useAccount } from "./account";
const Editor = dynamic(() => import("./editor"), { ssr: false });
const occasions = ["All", "Birthday", "Anniversary", "Apology", "Love"];
function Logo() {
  return (
    <a className="logo" href="#">
      Dearly
      <Heart size={18} fill="currentColor" />
    </a>
  );
}
function Hero({ preview }: { preview: (n: number) => void }) {
  const reduced = useReducedMotion();
  const { scrollY } = useScroll();
  const drift = useTransform(scrollY, [0, 640], [0, 64]);
  const x = useSpring(0, { stiffness: 96, damping: 18 });
  const y = useSpring(0, { stiffness: 96, damping: 18 });
  const left = useTransform(() => drift.get() * 0.82 + y.get());
  const right = useTransform(() => drift.get() * 0.46 - y.get());
  const reverse = useTransform(x, (v) => -v);
  return (
    <section
      className="hero"
      onPointerMove={(e) => {
        if (reduced || e.pointerType !== "mouse") return;
        const bounds = e.currentTarget.getBoundingClientRect();
        x.set(((e.clientX - bounds.left) / bounds.width - 0.5) * 19);
        y.set(((e.clientY - bounds.top) / bounds.height - 0.5) * 15);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      <div className="sparkles" aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <svg key={i} viewBox="0 0 32 40">
            <path d="M16 0C17 14 21 18 32 20C20 22 18 25 16 40C14 25 12 22 0 20C12 18 14 14 16 0Z" />
          </svg>
        ))}
      </div>
      {[0, 1].map((n) => (
        <motion.button
          key={n}
          style={
            reduced ? undefined : { x: n ? reverse : x, y: n ? right : left }
          }
          className={"snap s" + n}
          aria-label={"Preview " + catalog[n][0]}
          onClick={() => preview(n)}
        >
          <span className="print">
            <img src={art(n)} alt="" />
            {n ? "you & me ♡" : "birthday girl!"}
          </span>
          <img className="trinket" alt="" src={art(n ? 5 : 6)} />
        </motion.button>
      ))}
      <img className="bow" src={art(4)} alt="" />
      <img className="flower" src={art(10)} alt="" />
      <svg
        className="doodle"
        viewBox="0 0 102 80"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
      >
        <path
          pathLength="1"
          d="M15 28Q3 5 19 7Q34 8 38 25Q51 2 62 11Q77 27 32 58Q5 36 11 19M71 41Q72 24 81 38Q100 24 79 55Z"
        />
      </svg>
      <h1>
        <span>Little websites for</span>
        <br />
        <i>
          big feelings.
          <svg viewBox="0 0 380 18" preserveAspectRatio="none">
            <path
              pathLength="1"
              d="M3 15 Q135 -4 373 9 Q203 4 82 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </i>
      </h1>
      <p>
        Turn your photos, words, and inside jokes into a
        <br className="desktop" /> beautiful website for someone you love.
      </p>
      <a href="#templates" className="primary">
        Create your website <ArrowRight size={19} />
        <svg
          className="swirl"
          aria-hidden="true"
          viewBox="0 0 136 56"
          fill="none"
          strokeWidth="2.4"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path
            pathLength="1"
            d="M132 2C111 42 64 54 64 31C64 11 105 24 74 44C54 57 20 43 5 24M22 25L4 23L8 40"
          />
        </svg>
      </a>
    </section>
  );
}
export default function Home() {
  const [previewPage, choosePage] = useState(0);
  const reduced = useReducedMotion();
  const [route, go] = useState(""),
    [docs, list] = useState<Doc[]>([]),
    [samples, fill] = useState<Doc[]>([]),
    [preview, view] = useState<Doc | null>(null),
    [wide, size] = useState(false),
    [occasion, filter] = useState("All"),
    [style, look] = useState(""),
    [interaction, kind] = useState(""),
    [more, toggle] = useState(false),
    [menu, show] = useState(false),
    [modal, open] = useState(""),
    [err, error] = useState("");
  const { doc, load } = useBook(),
    account = useAccount();
  const [links, setLinks] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!account.token || route !== "#projects" || modal) {
      setLinks({});
      return;
    }
    let active = true;
    fetch("/api/status", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + account.token,
        "Content-Type": "application/json",
      },
      body: "{}",
    })
      .then((r) => r.json())
      .then((data) => {
        if (active && data.projects)
          setLinks(
            Object.fromEntries(
              data.projects.map((a: { id: string; live: string }) => [
                a.id,
                a.live,
              ]),
            ),
          );
      })
      .catch(() =>
        error("Could not load live links. Local drafts remain available."),
      );
    return () => {
      active = false;
    };
  }, [account.token, route, modal]);
  const refresh = () =>
    drafts()
      .then(list)
      .catch(() =>
        error("Browser storage unavailable. Please enable IndexedDB."),
      );
  useEffect(() => {
    fill(catalog.map((_, i) => createDoc(i)));
    refresh();
    function nav() {
      go(location.hash);
      show(false);
      view(null);
      open("");
      if (!["#templates", "#how"].includes(location.hash))
        window.scrollTo(0, 0);
      refresh();
    }
    nav();
    window.addEventListener("hashchange", nav);
    return () => window.removeEventListener("hashchange", nav);
  }, []);
  useEffect(() => {
    if (route.startsWith("#edit/") && doc?.id !== route.slice(6)) {
      const d = docs.find((d) => d.id === route.slice(6));
      if (d) load(d);
    }
  }, [route, docs]);
  useEffect(() => {
    if (route !== "#templates" && route !== "#how") return;
    const id = requestAnimationFrame(() =>
      document.getElementById(route.slice(1))?.scrollIntoView(),
    );
    return () => cancelAnimationFrame(id);
  }, [route]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        view(null);
        open("");
        show(false);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  function edit(d: Doc) {
    load(d);
    view(null);
    open("");
    location.hash = "edit/" + d.id;
  }
  function start(t: number) {
    edit(createDoc(t));
  }
  const projects = route === "#projects",
    editing = route.startsWith("#edit/"),
    dashboard = projects ? docs : samples;
  return (
    <main className={editing || projects ? "grain" : "grain landing"}>
      {editing ? (
        doc?.id === route.slice(6) ? (
          <Editor
            key={doc.id}
            doc={doc}
            start={start}
            preview={(index, desktop) => {
              choosePage(index);
              size(desktop);
              view(doc);
            }}
            publish={() => open("Publish")}
            cloud={() => open("Save to cloud")}
          />
        ) : (
          <div className="empty">
            Opening project… <a href="#projects">My projects</a>
          </div>
        )
      ) : (
        <>
          <div className={projects ? undefined : "picnic"}>
            <header>
              <Logo />
              <nav className={menu ? "shown" : ""}>
                <a href="#templates">Templates</a>
                <a href="#how">How it works</a>
                <a href="#projects">My projects</a>
              </nav>
              <div className="row">
                <button className="login" onClick={() => open("Account")}>
                  {account.user ? "Account" : "Sign in"}
                </button>
                <a className="primary small" href="#templates">
                  Get started <ArrowUpRight size={17} />
                </a>
                <button
                  className="hamb"
                  onClick={() => show(!menu)}
                  aria-label="Menu"
                >
                  <Menu />
                </button>
              </div>
            </header>
            {!projects && <Hero preview={(i) => view(samples[i])} />}
          </div>
          <section className="gallery" id="templates">
            <div className="bar">
              <h2>{projects ? "My projects" : "Explore templates"}</h2>
              {projects ? (
                <div className="row">
                  <button onClick={() => open("Account")}>
                    Cloud & connections
                  </button>
                  <a className="primary" href="#templates">
                    <Plus size={18} />
                    New project
                  </a>
                </div>
              ) : (
                <div className="filters">
                  {occasions.map((o, i) => {
                    const Icon = [LayoutGrid, CakeSlice, Heart, Mail, Sparkles][
                      i
                    ];
                    return (
                      <button
                        key={o}
                        onClick={() => filter(o)}
                        className={occasion === o ? "chosen" : ""}
                      >
                        <Icon size={16} />
                        {o}
                      </button>
                    );
                  })}
                  <button
                    aria-label="More filters"
                    className={style || interaction || more ? "chosen" : ""}
                    onClick={() => toggle(!more)}
                  >
                    <SlidersHorizontal size={17} />
                  </button>
                </div>
              )}
            </div>
            {!projects && more && (
              <div className="row extras">
                {[style, interaction].map((v, i) => (
                  <select
                    key={i}
                    value={v}
                    onChange={(e) => (i ? kind : look)(e.target.value)}
                  >
                    <option value="">
                      All {i ? "interactions" : "styles"}
                    </option>
                    {Array.from(new Set(catalog.map((a) => a[i + 2]))).map(
                      (x) => (
                        <option key={x}>{x}</option>
                      ),
                    )}
                  </select>
                ))}
                <button
                  onClick={() => {
                    look("");
                    kind("");
                    filter("All");
                  }}
                >
                  Reset
                </button>
              </div>
            )}
            {err && <p>{err}</p>}
            <div className="cards">
              {dashboard
                .filter(
                  (d) =>
                    projects ||
                    ((occasion === "All" ||
                      catalog[d.template][1] === occasion) &&
                      (!style || style === catalog[d.template][2]) &&
                      (!interaction || interaction === catalog[d.template][3])),
                )
                .map((d, index) => (
                  <motion.article
                    key={d.id}
                    layout={projects || reduced ? false : "position"}
                    initial={false}
                    onViewportEnter={(e) => e?.target.classList.add("arrived")}
                    viewport={{ once: true }}
                    transition={{
                      layout: { type: "spring", stiffness: 310, damping: 30 },
                    }}
                    style={
                      {
                        "--stagger": (index % 3) * 75 + "ms",
                      } as React.CSSProperties
                    }
                  >
                    <div
                      tabIndex={0}
                      role="button"
                      aria-label={"Preview " + d.name}
                      className="cover"
                      onKeyDown={(e) => e.key === "Enter" && view(d)}
                      onClick={() => view(d)}
                    >
                      <Story doc={d} still />
                      <span>
                        <Play size={15} fill="currentColor" /> Preview
                      </span>
                    </div>
                    <div className="bar">
                      <div>
                        <h3>{d.name}</h3>
                        <small>
                          {projects
                            ? new Date(d.updated).toLocaleString()
                            : catalog[d.template][1] +
                              "  ·  " +
                              catalog[d.template][2]}
                        </small>
                      </div>
                      <button
                        className="round"
                        aria-label="Edit"
                        onClick={() => (projects ? edit(d) : start(d.template))}
                      >
                        <ArrowUpRight />
                      </button>
                    </div>
                    {projects && (
                      <div className="row projectActions">
                        {links[d.id] ? (
                          <a
                            target="_blank"
                            rel="noreferrer"
                            className="red"
                            href={links[d.id]}
                          >
                            Live site ↗
                          </a>
                        ) : (
                          <small>Draft</small>
                        )}
                        <button
                          title="Rename"
                          onClick={async () => {
                            const name = prompt("Project name", d.name)?.trim();
                            if (name) {
                              await persist({
                                ...d,
                                name,
                                updated: Date.now(),
                              });
                              refresh();
                            }
                          }}
                        >
                          <PenLine />
                        </button>
                        <button
                          title="Duplicate"
                          onClick={async () => {
                            await persist({
                              ...d,
                              id: uid(),
                              name: d.name + " copy",
                              updated: Date.now(),
                            });
                            refresh();
                          }}
                        >
                          <Copy />
                        </button>
                        <button
                          title="Delete local draft"
                          onClick={async () => {
                            if (
                              confirm(
                                "Delete this local draft? Cloud and published copies will remain.",
                              )
                            ) {
                              await erase(d.id);
                              refresh();
                            }
                          }}
                        >
                          <Trash2 />
                        </button>
                        <button
                          onClick={() => {
                            load(d);
                            open("Publish");
                          }}
                        >
                          Deployments
                        </button>
                      </div>
                    )}
                  </motion.article>
                ))}
            </div>
            {!projects &&
              !dashboard.some(
                (d) =>
                  (occasion === "All" || catalog[d.template][1] === occasion) &&
                  (!style || style === catalog[d.template][2]) &&
                  (!interaction || interaction === catalog[d.template][3]),
              ) && <p>No matches. Try another filter.</p>}
            {projects && !docs.length && (
              <div className="empty">
                <FolderHeart size={54} />
                <h2>Your first gift starts here.</h2>
                <a href="#templates" className="primary">
                  Browse templates
                </a>
              </div>
            )}
          </section>
          {!projects && (
            <motion.section
              id="how"
              viewport={{ once: true, amount: 0.12 }}
              onViewportEnter={(e) => e?.target.classList.add("arrived")}
            >
              <div className="demo">
                <div className="phone">
                  {samples[0] && <Story doc={samples[0]} />}
                </div>
                <img className="demo-heart" alt="" src={art(6)} />
                <img className="demo-bloom" alt="" src={art(5)} />
              </div>
              <div className="steps">
                <h2>How it works</h2>
                {[
                  "Pick a design you love",
                  "Add photos, words & music",
                  "Publish and send the link",
                ].map((x, i) => (
                  <h3 key={x} style={{ animationDelay: (i + 1) * 120 + "ms" }}>
                    <i>0{i + 1}</i>
                    {x}
                  </h3>
                ))}
                <a className="primary" href="#templates">
                  Create your website <ArrowRight size={18} />
                </a>
              </div>
            </motion.section>
          )}
          <footer>
            <Logo />
            <span>Made for the people you love. ♡</span>
          </footer>
        </>
      )}
      {preview && (
        <div className="overlay">
          <div className="previewbar">
            <button aria-label="Close" onClick={() => view(null)}>
              <X />
            </button>
            <b>{preview.name}</b>
            <button
              className={!wide ? "red" : ""}
              aria-label="Phone"
              onClick={() => size(false)}
            >
              <Smartphone />
            </button>
            <button
              className={wide ? "red" : ""}
              aria-label="Desktop"
              onClick={() => size(true)}
            >
              <Monitor />
            </button>
            <button
              className="primary small"
              onClick={() =>
                editing
                  ? view(null)
                  : projects
                    ? edit(preview)
                    : start(preview.template)
              }
            >
              {editing
                ? "Back to editor"
                : projects
                  ? "Edit"
                  : "Use this template"}
            </button>
          </div>
          <div className={wide ? "full" : "phone"}>
            <Story
              doc={preview}
              wide={wide}
              startPage={editing ? previewPage : 0}
            />
          </div>
        </div>
      )}
      {modal && (
        <Account
          mode={modal}
          doc={doc}
          close={() => open("")}
          edit={edit}
          account={account}
        />
      )}
    </main>
  );
}
