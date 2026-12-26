// Ignoring and removing a contact (contacts.json): an ignored contact writes nothing and cannot be written to; a removed one also loses its
// chats and drops out of the list's live part; both can be undone; the character itself is not touched.
import { describe, expect, test } from "bun:test";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const messenger = await import(path.join(root, "plugins/messenger/plugin.js"));
const profiles = await import(path.join(root, "plugins/profiles/plugin.js"));

function makeHost() {
  const files = new Map<string, string>();
  const requests: { key: string; req: any }[] = [];
  const host = {
    fs: {
      read: (p: string) => {
        if (!files.has(p)) throw new Error("ENOENT");
        return files.get(p)!;
      },
      write: (p: string, c: string) => void files.set(p, c),
      remove: (p: string) => void files.delete(p),
      list: (d: string) => {
        const out = [...files.keys()].filter((k) => k.startsWith(d + "/") && !k.slice(d.length + 1).includes("/")).map((k) => k.slice(d.length + 1));
        if (!out.length) throw new Error("ENOENT");
        return out.sort();
      },
    },
    llm: { results: {}, request: (key: string, req: any) => void requests.push({ key, req }) },
    net: { results: {}, request: () => {} },
  };
  return { host, files, requests };
}
type H = ReturnType<typeof makeHost>;
const put = (h: H, p: string, v: unknown) => void h.files.set(p, JSON.stringify(v));
const get = (h: H, p: string) => JSON.parse(h.files.get(p)!);
const always = (status: string) => Array.from({ length: 8 }, () => Array.from({ length: 7 }, () => status));
const call = (h: H, method: string, p: string, body?: unknown) => messenger.handleRoute({ method, path: p, ...(method === "GET" ? { query: body } : { body }) }, h.host);

function seed() {
  const h = makeHost();
  for (const id of ["mavka", "yaryna"]) put(h, `profiles/${id}.json`, { id, name: id === "mavka" ? "Mavka" : "Yaryna", hue: 150, source: "own", about: "x", schedule: always("off") });
  put(h, "you.json", { active: "u1", personas: [{ id: "u1", name: "Serhii", about: "" }, { id: "u2", name: "Oksana", about: "" }] });
  return h;
}
const flags = (h: H, id: string) => {
  const c = call(h, "GET", "/messenger/contacts").json.contacts.find((x: any) => x.id === id);
  return { ignored: c.ignored, removed: c.removed };
};

test("a contact is neither ignored nor removed until the user says so", () => {
  const h = seed();
  expect(flags(h, "mavka")).toEqual({ ignored: false, removed: false });
  expect(h.files.has("contacts.json")).toBe(false);
});

test("ignoring: the contact stays, nothing can be sent to it, a reply that was owed is dropped; stop ignoring undoes it", () => {
  const h = seed();
  call(h, "POST", "/messenger/send", { id: "mavka", text: "hello" });
  expect(get(h, "chats/mavka.u1.json").pending).not.toBeNull();
  expect(call(h, "POST", "/messenger/contact", { id: "mavka", act: "ignore" }).json).toMatchObject({ ok: true, ignored: true, removed: false });
  expect(flags(h, "mavka")).toEqual({ ignored: true, removed: false });
  expect(flags(h, "yaryna")).toEqual({ ignored: false, removed: false });
  // the owed reply is gone and the history stays
  const chat = get(h, "chats/mavka.u1.json");
  expect(chat.pending).toBeNull();
  expect(chat.messages).toHaveLength(1);
  const refused = call(h, "POST", "/messenger/send", { id: "mavka", text: "still there?" });
  expect(refused.status).toBe(409);
  expect(refused.json.code).toBe("ignored");
  expect(get(h, "chats/mavka.u1.json").messages).toHaveLength(1);
  // nobody is asked for it by the tick, even with a due reply on disk
  chat.pending = { at: 1, dueAt: 1 };
  put(h, "chats/mavka.u1.json", chat);
  put(h, "profiles/mavka.json", { id: "mavka", name: "Mavka", hue: 150, source: "own", about: "x", schedule: always("online") });
  expect(messenger.dueChats(h.host.fs, Date.now()).map((x: any) => x.id)).toEqual([]);
  call(h, "POST", "/messenger/contact", { id: "mavka", act: "unignore" });
  expect(flags(h, "mavka")).toEqual({ ignored: false, removed: false });
  expect(h.files.has("contacts.json")).toBe(false);
  expect(messenger.dueChats(h.host.fs, Date.now()).map((x: any) => x.id)).toEqual(["mavka"]);
});

test("removing deletes the chats of every persona and hides the contact; restoring brings it back empty; the profile stays", () => {
  const h = seed();
  call(h, "POST", "/messenger/send", { id: "mavka", text: "hello" });
  put(h, "chats/mavka.u2.json", { id: "mavka", persona: "u2", messages: [], pending: null, failed: null, unread: false, shared: [] });
  put(h, "chats/yaryna.u1.json", { id: "yaryna", persona: "u1", messages: [], pending: null, failed: null, unread: false, shared: [] });
  expect(call(h, "POST", "/messenger/contact", { id: "mavka", act: "remove" }).json).toMatchObject({ ok: true, removed: true });
  expect(h.files.has("chats/mavka.u1.json")).toBe(false);
  expect(h.files.has("chats/mavka.u2.json")).toBe(false);
  expect(h.files.has("chats/yaryna.u1.json")).toBe(true);
  expect(h.files.has("profiles/mavka.json")).toBe(true);
  expect(flags(h, "mavka")).toEqual({ ignored: false, removed: true });
  expect(call(h, "POST", "/messenger/send", { id: "mavka", text: "hi" }).status).toBe(409);
  // a removed contact never writes first
  expect(messenger.planFirst(h.host.fs, Date.now(), () => 0)?.profile?.id).not.toBe("mavka");
  call(h, "POST", "/messenger/contact", { id: "mavka", act: "restore" });
  expect(flags(h, "mavka")).toEqual({ ignored: false, removed: false });
  expect(call(h, "GET", "/messenger/chat", { id: "mavka" }).json.chat.messages).toEqual([]);
});

test("removing an ignored contact leaves it removed only; unknown people and acts are refused", () => {
  const h = seed();
  call(h, "POST", "/messenger/contact", { id: "mavka", act: "ignore" });
  call(h, "POST", "/messenger/contact", { id: "mavka", act: "remove" });
  expect(get(h, "contacts.json")).toMatchObject({ ignored: {}, removed: { mavka: expect.any(Number) } });
  expect(call(h, "POST", "/messenger/contact", { id: "nobody", act: "ignore" }).status).toBe(404);
  expect(call(h, "POST", "/messenger/contact", { id: "mavka", act: "explode" }).status).toBe(400);
});

test("Start over's chats part carries the file", () => {
  expect(profiles.RESET_PARTS.chats).toContain("contacts.json");
});

describe("my status", () => {
  test("only the five known statuses are read; anything else is online", async () => {
    const { parseStatus } = await import("../src/screens/messenger/my-status");
    expect(parseStatus("dnd")).toBe("dnd");
    expect(parseStatus("off")).toBe("off");
    expect(parseStatus("invisible")).toBe("online");
    expect(parseStatus(null)).toBe("online");
  });
});

test("the user's own status is kept by the plugin; online is the absence of the file", () => {
  const h = seed();
  expect(call(h, "GET", "/messenger/status").json).toEqual({ status: "online" });
  expect(call(h, "POST", "/messenger/status", { status: "dnd" }).json).toEqual({ status: "dnd" });
  expect(get(h, "mystatus.json")).toEqual({ status: "dnd" });
  expect(call(h, "GET", "/messenger/status").json).toEqual({ status: "dnd" });
  expect(messenger.readMyStatus(h.host.fs)).toBe("dnd");
  expect(call(h, "POST", "/messenger/status", { status: "invisible" }).status).toBe(400);
  call(h, "POST", "/messenger/status", { status: "online" });
  expect(h.files.has("mystatus.json")).toBe(false);
});

test("do not disturb, unavailable and offline keep characters from opening a conversation; away does not", () => {
  const h = seed();
  put(h, "settings.json", { messengerFirst: true, messengerPerDay: 40 });
  for (const status of ["dnd", "na", "off"]) {
    call(h, "POST", "/messenger/status", { status });
    expect(messenger.planFirst(h.host.fs, Date.now(), () => 0)).toBeNull();
  }
  // "away" is not blocked: whatever planFirst answers now, it is the same as for "online"
  call(h, "POST", "/messenger/status", { status: "away" });
  const away = messenger.planFirst(h.host.fs, 1_700_000_000_000, () => 0);
  call(h, "POST", "/messenger/status", { status: "online" });
  expect(messenger.planFirst(h.host.fs, 1_700_000_000_000, () => 0)).toEqual(away);
});

test("Start over's settings part carries the status file", () => {
  expect(profiles.RESET_PARTS.settings).toContain("mystatus.json");
});
