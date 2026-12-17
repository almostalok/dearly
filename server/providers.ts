import { Octokit } from "octokit";
import { createHash } from "node:crypto";
import { generate, seal, unseal, random } from "./export";
import type { SupabaseClient } from "@supabase/supabase-js";
export type DB = SupabaseClient;
export const origin = () => new URL(process.env.APP_ORIGIN!).origin;
export const callback = (p: string) => origin() + "/api/" + p;
export function authorize(provider: string, owner: string) {
  const state = random();
  const url =
    provider === "github"
      ? "https://github.com/apps/" +
        process.env.GITHUB_APP_SLUG +
        "/installations/new"
      : "https://vercel.com/integrations/" +
        process.env.VERCEL_INTEGRATION_SLUG +
        "/new";
  return {
    url: url + "?state=" + state,
    cookie: seal({ provider, owner, state, expires: Date.now() + 600000 }),
  };
}
async function exchange(provider: string, params: Record<string, string>) {
  const git = provider === "github";
  const response = await fetch(
    git
      ? "https://github.com/login/oauth/access_token"
      : "https://api.vercel.com/v2/oauth/access_token",
    {
      method: "POST",
      headers: { Accept: "application/json" },
      body: new URLSearchParams({
        ...params,
        client_id: process.env[provider.toUpperCase() + "_CLIENT_ID"]!,
        client_secret: process.env[provider.toUpperCase() + "_CLIENT_SECRET"]!,
      }),
    },
  );
  const result = await response.json();
  if (!response.ok || !result.access_token) throw Error("Connection expired");
  return {
    token: result.access_token,
    refresh: result.refresh_token,
    expires: result.expires_in ? Date.now() + result.expires_in * 1000 : 0,
    team: result.team_id,
  };
}
export async function connect(
  db: DB,
  provider: string,
  cookie: string,
  state: string,
  code: string,
) {
  const connection = unseal(cookie);
  if (
    !["github", "vercel"].includes(provider) ||
    provider !== connection.provider ||
    !state ||
    state !== connection.state ||
    Date.now() > connection.expires ||
    !code
  )
    throw Error();
  const token = await exchange(provider, {
    code,
    grant_type: "authorization_code",
    redirect_uri: callback(provider),
  });
  await db
    .from("connections")
    .upsert({ provider, owner: connection.owner, secret: seal(token) })
    .throwOnError();
}
async function credentials(db: DB, owner: string, provider: string) {
  const { data } = await db
    .from("connections")
    .select("secret")
    .match({ provider, owner })
    .single()
    .throwOnError();
  let auth = unseal(data.secret);
  if (auth.expires && auth.expires < Date.now() + 120000) {
    auth = await exchange(provider, {
      grant_type: "refresh_token",
      refresh_token: auth.refresh,
    });
    await db
      .from("connections")
      .update({ secret: seal(auth) })
      .match({ owner, provider })
      .throwOnError();
  }
  return auth;
}
async function vercel(db: DB, owner: string) {
  const { token, team } = await credentials(db, owner, "vercel");
  return async (path: string, data?: any, sha?: string) => {
    const res = await fetch(
      "https://api.vercel.com/" +
        path +
        (team ? "?teamId=" + encodeURIComponent(team) : ""),
      {
        headers: {
          Authorization: "Bearer " + token,
          ...(sha
            ? {
                "x-vercel-digest": sha,
                "Content-Type": "application/octet-stream",
              }
            : { "Content-Type": "application/json" }),
        },
        method: data ? "POST" : "GET",
        body: sha ? data : JSON.stringify(data),
      },
    );
    if (!res.ok)
      throw Object.assign(Error("Vercel request failed"), {
        status: res.status,
      });
    return sha ? null : res.json();
  };
}
export async function check(db: DB, p: any, job: string) {
  const { data } = await db
    .from("deployments")
    .select("*")
    .match({ id: job, project: p.id })
    .single()
    .throwOnError();
  if (data.status !== "building") return data;
  const api = await vercel(db, p.owner);
  const d = await api("v13/deployments/" + data.provider_id);
  const status =
    d.readyState === "READY"
      ? "ready"
      : ["ERROR", "CANCELED"].includes(d.readyState)
        ? "failed"
        : "building";
  const url =
    status === "ready"
      ? p.live ||
        "https://" +
          (d.alias?.find((s: string) => s.endsWith(".vercel.app")) || d.url)
      : null;
  if (url && !p.live && d.alias?.length)
    await db
      .from("projects")
      .update({ live: url })
      .eq("id", p.id)
      .throwOnError();
  await db
    .from("deployments")
    .update({ status, url })
    .eq("id", job)
    .throwOnError();
  return { id: job, status, url };
}
export async function publish(db: DB, p: any, name: string, pass: string) {
  if (!name.trim() || (pass && (pass.length < 8 || pass.length > 256)))
    throw Error("Invalid input");
  const lease = new Date(Date.now() + 300000).toISOString();
  const claim = await db
    .from("projects")
    .update({ lease })
    .eq("id", p.id)
    .or("lease.is.null,lease.lt." + new Date().toISOString())
    .select("id")
    .single();
  if (!claim.data) throw Error("Already publishing");
  try {
    const { data: previous } = await db
      .from("deployments")
      .select("id")
      .match({ project: p.id, status: "building" })
      .limit(1)
      .maybeSingle();
    if (previous) {
      const result = await check(db, p, previous.id);
      if (result.status === "building") return result;
    }
    async function save(fields: object) {
      await db
        .from("projects")
        .update(fields)
        .match({ id: p.id, lease })
        .select("id")
        .single()
        .throwOnError();
    }
    const { token } = await credentials(db, p.owner, "github");
    const gh = new Octokit({
      auth: token,
      log: { debug() {}, info() {}, warn() {}, error() {} },
    }).rest;
    const api = await vercel(db, p.owner);
    const { files, env } = await generate(
      p.doc,
      pass,
      async (src) => {
        if (
          !src.startsWith("media:" + p.owner + "/") ||
          !/^media:[a-f0-9-]+\/[a-f0-9]{64}$/.test(src)
        )
          throw Error();
        const { data, error } = await db.storage
          .from("media")
          .download(src.slice(6));
        if (error) throw error;
        return data;
      },
      origin(),
    );
    const slug =
      p.slug ||
      (name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 45)
        .replace(/^-+|-+$/g, "") || "dearly") +
        "-" +
        random().slice(0, 10);
    if (!p.slug) await save({ slug });
    const {
      data: { login: owner },
    } = await gh.users.getAuthenticated();
    const repo = { owner, repo: slug };
    const marker = "Dearly gift " + p.id;
    const { data: repository } = await gh.repos.get(repo).catch(async (e) => {
      if (e.status !== 404 || p.repo) throw e;
      return gh.repos.createForAuthenticatedUser({
        name: slug,
        private: true,
        auto_init: true,
        description: marker,
      });
    });
    if (
      !repository.private ||
      repository.description !== marker ||
      (p.repo && p.repo !== repository.full_name)
    )
      throw Error("Repository mismatch");
    if (!p.repo) await save({ repo: repository.full_name });
    const ref = "heads/" + repository.default_branch;
    const { data: branch } = await gh.git.getRef({ ...repo, ref });
    if (p.head && p.head !== branch.object.sha)
      throw Error("Remote changes detected");
    const tree = [],
      uploads = [];
    for (const [file, content] of Object.entries(files)) {
      const sha = createHash("sha1").update(content).digest("hex");
      const [{ data: blob }] = await Promise.all([
        gh.git.createBlob({
          ...repo,
          content: content.toString("base64"),
          encoding: "base64",
        }),
        api("v2/files", content, sha),
      ]);
      tree.push({
        path: file,
        mode: "100644" as const,
        type: "blob" as const,
        sha: blob.sha,
      });
      uploads.push({ file, sha, size: content.length });
    }
    const { data: root } = await gh.git.createTree({ ...repo, tree });
    const { data: commit } = await gh.git.createCommit({
      ...repo,
      message: "Publish Dearly website",
      tree: root.sha,
      parents: [branch.object.sha],
    });
    await gh.git.updateRef({ ...repo, ref, sha: commit.sha });
    await save({ head: commit.sha });
    let project = p.vercel;
    if (!project) {
      const found = await api("v9/projects/" + slug).catch((e) => {
        if (e.status !== 404) throw e;
        return api("v10/projects", { name: slug, framework: null });
      });
      project = found.id;
      await save({ vercel: project });
    }
    const dep = await api("v13/deployments", {
      name: slug,
      project,
      target: "production",
      files: uploads,
      env,
      projectSettings: { framework: null },
    });
    const { data } = await db
      .from("deployments")
      .insert({ project: p.id, provider_id: dep.id, status: "building" })
      .select("id,status")
      .single()
      .throwOnError();
    return data;
  } finally {
    await db
      .from("projects")
      .update({ lease: null })
      .match({ id: p.id, lease });
  }
}
