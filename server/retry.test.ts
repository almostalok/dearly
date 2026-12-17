import { test, vi, expect } from "vitest";
import { publish } from "./providers";
import { createDoc } from "../app/model";
import { seal } from "./export";
const fake = vi.hoisted(() => ({ rest: {} as any }));
vi.mock("octokit", () => ({
  Octokit: class {
    rest = fake.rest;
  },
}));
test("a failed Vercel deployment retries against the same private repo and project", async () => {
  vi.stubEnv("APP_ORIGIN", "https://dearly.example");
  vi.stubEnv("DEARLY_KEY", "01".repeat(32));
  const doc = createDoc(2);
  const project: any = { id: doc.id, owner: "person", doc };
  let head = "initial",
    repo: any = null;
  const createRepo = vi.fn(async (params: any) => ({
    data: (repo = {
      ...params,
      default_branch: "main",
      full_name: "test/" + params.name,
    }),
  }));
  fake.rest = {
    users: { getAuthenticated: async () => ({ data: { login: "test" } }) },
    repos: {
      createForAuthenticatedUser: createRepo,
      get: async () => {
        if (!repo) throw { status: 404 };
        return { data: repo };
      },
    },
    git: {
      getRef: async () => ({ data: { object: { sha: head } } }),
      createTree: async () => ({ data: { sha: "tree" } }),
      createBlob: async () => ({ data: { sha: "blob" } }),
      createCommit: async () => ({ data: { sha: head + "1" } }),
      updateRef: async ({ sha }: any) => {
        head = sha;
      },
    },
  };
  const db: any = {
    from: (table: string) => {
      const q: any = {
        update: (patch: any) => {
          Object.assign(project, patch);
          return q;
        },
        select: () => q,
        insert: () => q,
        single: () => q,
        match: () => q,
        limit: () => q,
        maybeSingle: () => ({ data: null }),
        or: () => q,
        eq: () => q,
        throwOnError: () => ({
          data:
            table === "connections"
              ? { secret: seal({ token: "ok" }) }
              : { status: "building" },
        }),
        data: project,
      };
      return q;
    },
  };
  let deployments = 0,
    projects = 0;
  vi.stubGlobal("fetch", async (path: string) => {
    if (path.includes("/v9/")) return { ok: false, status: 404 };
    if (path.includes("/v10/")) projects++;
    if (path.includes("/deployments") && ++deployments === 1)
      return { ok: false, status: 500 };
    return { ok: true, json: async () => ({ id: "id" }) };
  });
  await expect(publish(db, project, "A Gift", "")).rejects.toThrow("Vercel");
  expect(project.lease).toBeNull();
  await expect(publish(db, project, "A Gift", "")).resolves.toMatchObject({
    status: "building",
  });
  expect(createRepo).toHaveBeenCalledOnce();
  expect(repo.private).toBe(true);
  expect(deployments).toBe(2);
  expect(projects).toBe(1);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
