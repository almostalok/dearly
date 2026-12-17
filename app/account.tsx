import { createClient, Session } from "@supabase/supabase-js";
import { useState, useEffect } from "react";
import { X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Doc } from "./model";
import { persist } from "./store";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const client = url && key ? createClient(url, key) : null;
export function useAccount() {
  const [session, set] = useState<Session | null>(null);
  useEffect(() => {
    const sub = client?.auth.onAuthStateChange((_, s) => set(s));
    return () => sub?.data.subscription.unsubscribe();
  }, []);
  return { user: session?.user, token: session?.access_token };
}
type State = {
  projects: { id: string; name: string }[];
  history: { id: string; status: string; url: string }[];
  github: boolean;
  vercel: boolean;
};
export function Account({
  mode,
  account,
  doc,
  close,
  edit,
}: {
  mode: string;
  account: ReturnType<typeof useAccount>;
  doc: Doc | null;
  close: () => void;
  edit: (d: Doc) => void;
}) {
  const [email, set] = useState(""),
    [message, tell] = useState(""),
    [busy, wait] = useState(false),
    [state, load] = useState<State>(),
    [pass, code] = useState(""),
    [privacy, protect] = useState(false),
    [name, title] = useState(doc?.name || "");
  async function api(action: string, body: any = {}) {
    const res = await fetch("/api/" + action, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + account.token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ id: doc?.id, ...body }),
    });
    const result = await res.json();
    if (!res.ok) throw Error(result.error || "Request failed");
    return result;
  }
  async function run(fn: () => Promise<void>) {
    wait(true);
    tell("");
    try {
      await fn();
    } catch (e) {
      tell((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function refresh() {
    load(await api("status"));
  }
  useEffect(() => {
    if (account.user) run(refresh);
  }, [account.token]);
  async function save() {
    if (!doc || !client || !account.user) return;
    tell("Saving project…");
    const copy = structuredClone(doc);
    async function media(src: string) {
      if (!src.startsWith("data:")) return src;
      const blob = await (await fetch(src)).blob();
      const digest = await crypto.subtle.digest(
        "SHA-256",
        await blob.arrayBuffer(),
      );
      const hash = Array.from(new Uint8Array(digest), (x) =>
        x.toString(16).padStart(2, "0"),
      ).join("");
      const path = account.user!.id + "/" + hash;
      const { error } = await client!.storage
        .from("media")
        .upload(path, blob, { upsert: false });
      if (error && !/exist|duplicate/i.test(error.message)) throw error;
      return "media:" + path;
    }
    for (const a of copy.sections.flatMap((s) => s.items))
      if (a.src) a.src = await media(a.src);
    if (copy.music) copy.music = await media(copy.music);
    await api("save", { doc: copy });
    tell("Saved to your account.");
    await refresh();
  }
  async function restore(id: string) {
    const d: Doc = await api("restore", { id });
    async function media(src: string) {
      if (!src.startsWith("media:")) return src;
      const { data, error } = await client!.storage
        .from("media")
        .download(src.slice(6));
      if (error) throw error;
      return new Promise<string>((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result));
        r.onerror = rej;
        r.readAsDataURL(data);
      });
    }
    if (
      !confirm(
        "Open cloud version? This replaces any local changes to this project.",
      )
    )
      return;
    for (const a of d.sections.flatMap((s) => s.items))
      if (a.src) a.src = await media(a.src);
    if (d.music) d.music = await media(d.music);
    await persist(d);
    edit(d);
  }
  async function publish() {
    await save();
    tell("Preparing repository and deployment…");
    let job = await api("publish", { name, pass: privacy ? pass : "" });
    code("");
    for (let n = 0; n < 80 && job.status === "building"; n++) {
      tell("Building on Vercel…");
      await new Promise((r) => setTimeout(r, 3000));
      job = await api("deployment", { job: job.id });
    }
    await refresh();
    tell(
      job.status === "ready"
        ? "Your gift is live!"
        : job.status === "building"
          ? "Still building. Check deployment history shortly."
          : "Deployment failed. Retry when ready.",
    );
  }
  return (
    <div className="overlay">
      <div className="dialog" role="dialog" aria-label={mode}>
        <div className="bar">
          <h2>{mode}</h2>
          <button onClick={close}>
            <X />
          </button>
        </div>
        {!client ? (
          <>
            <p>
              Cloud accounts and publishing aren’t configured on this
              installation.
            </p>
            <small>
              Local editing, previews and drafts work without an account. See
              README.md for Supabase and provider setup.
            </small>
          </>
        ) : !account.user ? (
          <>
            <p>Sign in by email to keep projects in the cloud and publish.</p>
            <input
              placeholder="Email address"
              type="email"
              value={email}
              onChange={(e) => set(e.target.value)}
            />
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  const { error } = await client.auth.signInWithOtp({
                    email,
                    options: { emailRedirectTo: location.origin },
                  });
                  if (error) throw error;
                  tell("Check your inbox for your sign-in link.");
                })
              }
            >
              Send sign-in link
            </button>
          </>
        ) : (
          <>
            <div className="bar">
              {account.user.email}
              <button onClick={() => client.auth.signOut()}>Sign out</button>
            </div>
            {state && (
              <>
                {mode !== "Save to cloud" &&
                  (["github", "vercel"] as const).map((provider) => (
                    <button
                      key={provider}
                      className="secondary"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          if (state[provider]) {
                            await api("disconnect", { provider });
                            await refresh();
                          } else
                            location.assign(
                              (await api("connect", { provider })).url,
                            );
                        })
                      }
                    >
                      {state[provider] ? "Disconnect" : "Connect"}{" "}
                      {provider === "github" ? "GitHub" : "Vercel"}
                    </button>
                  ))}
                {mode === "Account" ? (
                  <>
                    <h4>Cloud projects</h4>
                    {state.projects.map((p) => (
                      <div className="bar" key={p.id}>
                        <button onClick={() => run(() => restore(p.id))}>
                          {p.name} ↗
                        </button>
                        <button
                          onClick={() =>
                            run(async () => {
                              if (
                                confirm(
                                  "Delete the cloud draft? This keeps any deployments and local copies.",
                                )
                              ) {
                                await api("delete", { id: p.id });
                                await refresh();
                              }
                            })
                          }
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </>
                ) : mode === "Save to cloud" ? (
                  <button
                    disabled={busy}
                    className="primary"
                    onClick={() => run(save)}
                  >
                    Save current version
                  </button>
                ) : (
                  <>
                    <label>
                      Website name
                      <input
                        value={name}
                        onChange={(e) => title(e.target.value)}
                      />
                    </label>
                    <select
                      value={privacy ? "private" : "public"}
                      onChange={(e) => protect(e.target.value === "private")}
                    >
                      <option value="public">
                        Public · Anyone with the link
                      </option>
                      <option value="private">Passcode protected</option>
                    </select>
                    {privacy && (
                      <small>
                        For protected pages each file must be under 4 MB.
                      </small>
                    )}
                    {privacy && (
                      <input
                        type="password"
                        maxLength={256}
                        placeholder="Passcode (8+ characters)"
                        value={pass}
                        onChange={(e) => code(e.target.value)}
                      />
                    )}
                    <small>
                      Previously shared pages and old deployment links may still
                      be accessible. Publishing saves a cloud copy and creates
                      or updates a private GitHub repository and a Vercel
                      project.
                    </small>
                    <button
                      className="primary"
                      disabled={
                        busy ||
                        !state.github ||
                        !state.vercel ||
                        !name.trim() ||
                        (privacy && pass.length < 8)
                      }
                      onClick={() => run(publish)}
                    >
                      Publish website
                    </button>
                    <h4>Deployment history</h4>
                    {state.history.map((j) => (
                      <div key={j.id}>
                        {j.status === "ready" ? (
                          <>
                            <a target="_blank" rel="noreferrer" href={j.url}>
                              {j.url}
                            </a>
                            <div className="row">
                              <QRCodeSVG size={72} value={j.url} />
                              <button
                                onClick={() =>
                                  navigator.clipboard
                                    .writeText(j.url)
                                    .then(() => tell("Link copied"))
                                }
                              >
                                Copy link
                              </button>
                              <a
                                target="_blank"
                                rel="noreferrer"
                                href={
                                  "https://wa.me/?text=" +
                                  encodeURIComponent(j.url)
                                }
                              >
                                WhatsApp
                              </a>
                            </div>
                          </>
                        ) : j.status === "building" ? (
                          <button
                            onClick={() =>
                              run(async () => {
                                await api("deployment", { job: j.id });
                                await refresh();
                              })
                            }
                          >
                            Check deployment
                          </button>
                        ) : (
                          j.status
                        )}
                      </div>
                    ))}
                  </>
                )}
              </>
            )}
          </>
        )}
        {message && <p role="status">{message}</p>}
      </div>
    </div>
  );
}
