// The design preview's forum (mock data): every board and sub-forum the page offers opens as itself, not as one fixed board.
import { expect, test } from "bun:test";
import { CATEGORIES, previewBoard } from "@/mock/forum";

test("each board and sub-forum of the preview has its own head and topics", () => {
  const boards = CATEGORIES.flatMap((c) => c.boards);
  const subs = previewBoard("guest").board.subs ?? [];
  for (const b of [...boards, ...subs]) {
    const got = previewBoard(b.id);
    expect(got.board).toMatchObject({ id: b.id, name: b.name });
    expect(got.rows.length).toBeGreaterThan(0);
  }
  expect(subs.length).toBeGreaterThan(0);
  for (const s of subs) expect(previewBoard(s.id).board.parent?.id).toBe("guest");
});
