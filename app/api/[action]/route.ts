import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  authorize,
  check,
  connect,
  publish,
  origin,
} from "../../../server/providers";
import { sign } from "../../../server/export";
export const maxDuration = 300;
const db = () =>
  createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
const ok = (data: unknown) =>
  NextResponse.json(data, {
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (error: string, status = 400) =>
  NextResponse.json({ error }, { status });
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  try {
    await connect(
      db(),
      req.nextUrl.pathname.split("/").at(-1)!,
      req.cookies.get("dearly-oauth")?.value || "",
      q.get("state") || "",
      q.get("code") || "",
    );
    const res = NextResponse.redirect(origin() + "/#projects");
    res.cookies.delete("dearly-oauth");
    return res;
  } catch {
    return fail("Account connection failed. Return to Dearly and try again.");
  }
}
export async function POST(req: NextRequest) {
  const action = req.nextUrl.pathname.split("/").at(-1);
  try {
    const supa = db(),
      body = await req.json();
    if (action === "limit") {
      const [id, tag] = body.token.split(".");
      if (
        !id ||
        tag !== sign("rate:" + id) ||
        !/^[a-f0-9]{64}$/.test(body.visitor)
      )
        return fail("Denied", 403);
      const { data } = await supa.rpc("allow_attempt", {
        k: id + ":" + body.visitor,
      });
      return data ? ok(true) : fail("Wait", 429);
    }
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return fail("Sign in", 401);
    const {
      data: { user },
    } = await supa.auth.getUser(auth.slice(7));
    if (!user) return fail("Sign in again", 401);
    const owner = user.id,
      { provider, id } = body;
    if (action === "connect" || action === "disconnect") {
      if (!["github", "vercel"].includes(provider))
        return fail("Unknown provider");
      if (action === "disconnect") {
        await supa
          .from("connections")
          .delete()
          .match({ owner, provider })
          .throwOnError();
        return ok(true);
      }
      const { cookie, url } = authorize(provider, owner);
      const res = ok({ url });
      res.cookies.set("dearly-oauth", cookie, {
        httpOnly: true,
        sameSite: "lax",
        secure: origin().startsWith("https:"),
        maxAge: 600,
        path: "/",
      });
      return res;
    }
    const { data: project } = id
      ? await supa
          .from("projects")
          .select("*")
          .match({ owner, id })
          .maybeSingle()
          .throwOnError()
      : { data: null };
    if (action === "status") {
      const { data: projects } = await supa
        .from("projects")
        .select("id,name,live")
        .eq("owner", owner)
        .not("doc", "is", null)
        .order("updated", { ascending: false })
        .throwOnError();
      const { data: c } = await supa
        .from("connections")
        .select("provider")
        .eq("owner", owner)
        .throwOnError();
      const history = project
        ? (
            await supa
              .from("deployments")
              .select("id,status,url")
              .eq("project", id)
              .order("created", { ascending: false })
              .throwOnError()
          ).data
        : [];
      return ok({
        history,
        projects,
        github: c.some((x) => x.provider === "github"),
        vercel: c.some((x) => x.provider === "vercel"),
      });
    }
    if (action === "save") {
      const { doc } = body;
      if (
        !id ||
        doc.id !== id ||
        doc.version !== 1 ||
        !doc.sections?.length ||
        JSON.stringify(doc).length > 1000000
      )
        return fail("Invalid project");
      const fields = { name: doc.name, doc, updated: new Date().toISOString() };
      await (
        project
          ? supa.from("projects").update(fields).match({ owner, id })
          : supa.from("projects").insert({ ...fields, owner, id })
      ).throwOnError();
      return ok(true);
    }
    if (!project) return fail("Project not found", 404);
    if (action === "delete") {
      await supa
        .from("projects")
        .update({ doc: null, name: "" })
        .match({ owner, id })
        .throwOnError();
      return ok(true);
    }
    if (action === "restore") return ok(project.doc);
    if (action === "publish")
      return ok(await publish(supa, project, body.name, body.pass));
    if (action === "deployment")
      return ok(await check(supa, project, body.job));
    return fail("Unknown request");
  } catch (e) {
    const message = (e as Error).message;
    return fail(
      [
        "Protected files must be under 4 MB",
        "Already publishing",
        "Remote changes detected",
        "Invalid input",
        "Repository mismatch",
        "Connection expired",
      ].includes(message)
        ? message
        : action === "publish"
          ? "Publish failed. Check your connections and permissions, then retry. Your draft is safe."
          : "Check the server configuration or reconnect your account.",
      500,
    );
  }
}
