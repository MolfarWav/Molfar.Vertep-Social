// An uploaded still PNG is stored as WebP; pictures that would lose something by it, or gain nothing, stay as they are.
import { afterAll, beforeAll, expect, test } from "bun:test";

const g = globalThis as any;
const kept = { fetch: g.fetch, bitmap: g.createImageBitmap, document: g.document, location: g.location };
let sent: { type: string; size: number }[] = [];
let asked: { type: string; quality: number; w: number; h: number }[] = [];
let webpBytes = 100;
let bitmap = { width: 700, height: 724 };
let api: typeof import("../src/screens/profiles/picture-api");

beforeAll(async () => {
  g.location ??= { search: "", pathname: "/app/u/social/", href: "http://localhost/app/u/social/", origin: "http://localhost" };
  g.createImageBitmap = async () => bitmap;
  g.document = {
    ...(kept.document ?? {}),
    createElement: () => {
      const c: any = { width: 0, height: 0, getContext: () => ({ drawImage: () => {} }) };
      c.toBlob = (done: (b: Blob) => void, type: string, quality: number) => {
        asked.push({ type, quality, w: c.width, h: c.height });
        done(new Blob([new Uint8Array(webpBytes)], { type }));
      };
      return c;
    },
  };
  g.fetch = async (_url: string, init: any) => {
    sent.push({ type: init.headers["content-type"], size: init.body.size });
    return new Response(JSON.stringify({ id: "a".repeat(64) }), { status: 200 });
  };
  api = await import("../src/screens/profiles/picture-api");
});
afterAll(() => {
  g.fetch = kept.fetch;
  g.createImageBitmap = kept.bitmap;
  g.document = kept.document;
});

const upload = async (type: string, size: number, out: number, dims = { width: 700, height: 724 }) => {
  sent = [];
  asked = [];
  webpBytes = out;
  bitmap = dims;
  await api.uploadPicture(new File([new Uint8Array(size)], "smile.png", { type }), { side: 1280, maxBytes: 10 * 1024 * 1024 });
  return sent[0]!;
};

test("a PNG that needs no scaling is still stored as WebP, at its own size", async () => {
  expect(await upload("image/png", 4000, 1000)).toEqual({ type: "image/webp", size: 1000 });
  expect(asked).toEqual([{ type: "image/webp", quality: api.WEBP_QUALITY, w: 700, h: 724 }]);
});

test("a PNG that WebP does not make smaller stays a PNG", async () => {
  expect(await upload("image/png", 500, 900)).toEqual({ type: "image/png", size: 500 });
});

test("a JPEG or a WebP that fits, and a GIF, are not encoded again", async () => {
  for (const type of ["image/jpeg", "image/webp", "image/gif"]) {
    expect(await upload(type, 4000, 1000)).toEqual({ type, size: 4000 });
    expect(asked).toEqual([]);
  }
});

test("a picture over the side is scaled, whatever its type", async () => {
  expect(await upload("image/png", 4000, 1000, { width: 1280, height: 2560 })).toEqual({ type: "image/webp", size: 1000 });
  expect(asked[0]).toMatchObject({ w: 640, h: 1280 });
});
