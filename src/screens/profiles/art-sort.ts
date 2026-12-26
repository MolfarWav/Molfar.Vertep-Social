// Asks the model what each picture of an upload shows (POST /profiles/look), so a pile of sprite files lands in the right type and
// expression. The page sends small copies on white, four at a time; the files themselves are uploaded afterwards, untouched by this.
// The design preview has no model: every picture comes back unknown and the file names decide.
import { PREVIEW, call } from "@/lib/api";
import type { Seen } from "./art";

const BATCH = 4; // the engine takes at most four pictures in one request
const SIDE = 512; // enough to tell a face from a full figure, and cheap

/** A JPEG copy for the model, at most SIDE pixels, a transparent background made white. */
async function smallCopy(file: File): Promise<{ data: string; mimeType: string }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, SIDE / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("the picture could not be read");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return { data: canvas.toDataURL("image/jpeg", 0.85).split(",")[1] ?? "", mimeType: "image/jpeg" };
}

export interface Looked {
  /** By file index; null where nothing is known. */
  seen: (Seen | null)[];
  /** Why the model stopped looking; "" when it saw everything. */
  error: string;
}

export async function lookAt(files: File[], progress: (done: number) => void): Promise<Looked> {
  const seen: (Seen | null)[] = files.map(() => null);
  if (PREVIEW) return { seen, error: "" };
  for (let from = 0; from < files.length; from += BATCH) {
    progress(from);
    try {
      const pictures = await Promise.all(files.slice(from, from + BATCH).map(smallCopy));
      const res = await call<{ ok?: boolean; error?: string; items?: Seen[] }>("POST", "/profiles/look", { pictures });
      if (!res.ok || !res.items) return { seen, error: res.error ?? "no answer" };
      res.items.forEach((item, i) => (seen[from + i] = item));
    } catch (e) {
      return { seen, error: e instanceof Error ? e.message : String(e) };
    }
  }
  return { seen, error: "" };
}
