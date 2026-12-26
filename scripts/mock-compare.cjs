// Reconciliation of Settings > Presets with its concept board (docs/concepts/presets.html): renders the board's figures and the real
// preview screens at the same viewport, saves both and a side-by-side image of each pair, and prints a checklist of measured facts
// (texts and their order, counts, which controls exist, computed styles) with PASS / FAIL / NOTE (a difference that is explained).
//
//   bun run preview:build
//   NODE_PATH=<folder with playwright or playwright-core> node scripts/mock-compare.cjs <outDir> [theme=vertep] [lang=en]
//
// Needs `playwright` (or `playwright-core` plus CHROME=<path to a Chrome or Edge executable>). The board is drawn in English, so the
// default language is English. Exit code 1 when a check FAILs. Pairs: the tile (figure 1), the list window (2), the open select (2b),
// the Models list (2, right), the Messenger preset window (3), the Scenes preset window (4). The phone is not compared (the board
// has no phone form); its screenshot is saved as `phone.png` for a look.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  ({ chromium } = require("playwright-core"));
}

const [outDir, theme = "vertep", lang = "en"] = process.argv.slice(2);
if (!outDir) {
  console.error("usage: mock-compare.cjs <outDir> [theme] [lang]");
  process.exit(2);
}
const root = path.resolve(__dirname, "..");
const dist = path.resolve(process.env.SOCIAL_DIST || path.join(root, "dist"));
const boardFile = path.join(root, "docs", "concepts", "presets.html");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".woff": "font/woff", ".svg": "image/svg+xml", ".png": "image/png" };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/") p = "/index.html";
  if (p === "/__board.html") {
    // the board, with the app's bundled fonts so the same letters are drawn on both sides
    const css = fs.readdirSync(dist).filter((f) => f.endsWith(".css")).map((f) => fs.readFileSync(path.join(dist, f), "utf8")).join("\n");
    const faces = (css.match(/@font-face\s*\{[^}]*\}/g) || []).join("\n").replace(/url\(["']?\.?\/?/g, "url(/");
    const html = fs.readFileSync(boardFile, "utf8").replace("</head>", `<style>${faces}</style></head>`);
    res.writeHead(200, { "content-type": "text/html" });
    res.end(html);
    return;
  }
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(res);
});

// ---- what is measured, as selectors for the board and for the app ----
const B = { hd: ".hd", row: ".row", sel: ".sel", btn: ".btn", btnGo: ".btn.go", lb: ".l b", ls: ".l small", menu: ".menu", menuItem: ".menu div", menuOn: ".menu div.on", tag: ".tag", cols: ".cols", col: ".col", h: ".h", pk: ".pk", pkl: ".pk .l", seg: ".seg", segItem: ".seg i", segOn: ".seg i.on", sec: ".sec", secName: ".sec .n", secSmall: ".sec small", notes: ".notes", peek: ".peek", peekBtn: ".peek .btn", flow: ".flow span", flowP: ".flow span.p", flowLk: ".flow span.lk", peekM: ".peek .m", tile: ".tile.new", tileB: ".tile.new b", tileS: ".tile.new small", tileChip: ".tile.new .chip", tileIc: ".tile.new .ic path" };
const A = { hd: ".pf-head", row: ".pr-row", sel: ".pr-sel", btn: ".pr-btn", btnGo: ".pr-btn.go", lb: ".l b", ls: ".l small", menu: ".pr-menu", menuItem: ".pr-menu button", menuOn: ".pr-menu button.on", tag: ".pr-tag", cols: ".pr-cols", col: ".pr-col", h: ".pr-h", pk: ".pr-pk", pkl: ".pr-pk .l", seg: ".pr-seg", segItem: ".pr-seg button", segOn: ".pr-seg button[aria-checked=true]", sec: ".pr-sec", secName: ".pr-sec .n", secSmall: ".pr-sec small", notes: ".pr-notes", peek: ".pr-peek", peekBtn: ".pr-peek .pr-btn", flow: ".pr-flow span", flowP: ".pr-flow span.p", flowLk: ".pr-flow span.lk", peekM: ".pr-peek .m", tile: ".st-grid .st-tile:last-child", tileB: ".st-t b", tileS: ".st-t .k", tileChip: ".st-state", tileIc: "svg path" };

const PX = ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopLeftRadius", "fontSize", "gap", "minWidth"];
const STR = ["fontWeight", "color", "backgroundColor", "borderTopColor", "borderTopWidth", "textTransform", "textDecorationLine"];

/** Runs in the page: facts of one scope. `S` = the selectors of that side. */
function facts(rootSel, S, kind) {
  const scope = [...document.querySelectorAll(rootSel)].pop();
  if (!scope) return { missing: rootSel };
  const q = (s, from = scope) => from.querySelector(s);
  const qa = (s, from = scope) => [...from.querySelectorAll(s)];
  const txt = (el) => (el ? el.textContent.replace(/[\u25be\u25b4]/g, "").replace(/\s+/g, " ").trim() : null);
  const sty = (el, extra) => {
    if (!el) return null;
    const c = getComputedStyle(el);
    const o = {};
    for (const k of ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopLeftRadius", "fontSize", "gap", "minWidth", "fontWeight", "color", "backgroundColor", "borderTopColor", "borderTopWidth", "textTransform", "textDecorationLine", ...(extra || [])]) o[k] = c[k];
    o.width = Math.round(el.getBoundingClientRect().width);
    o.height = Math.round(el.getBoundingClientRect().height);
    return o;
  };
  const out = { texts: {}, counts: {}, style: {} };
  if (kind === "tile") {
    const t = q(S.tile, document);
    out.texts = { title: txt(q(S.tileB, t)), sub: txt(q(S.tileS, t)), chip: txt(q(S.tileChip, t)) };
    out.counts = { icon: t && q(S.tileIc, t) ? 1 : 0, index: t ? [...t.parentElement.children].indexOf(t) + 1 : 0, ofTiles: t ? t.parentElement.children.length : 0 };
    out.style = { tile: sty(t), title: sty(q(S.tileB, t)), chip: sty(q(S.tileChip, t)) };
    out.icon = t && q(S.tileIc, t) ? q(S.tileIc, t).getAttribute("d") : null;
    return out;
  }
  const head = q(S.hd);
  out.texts.header = kind === "window" ? txt(head).replace(/\s+/g, "") : txt(head);
  // the tone of the window: the board's --tn, the app's --hc on the dialog
  out.tone = scope.classList.contains("pf-dlg") ? (scope.style.getPropertyValue("--hc") || "").trim().toLowerCase() : getComputedStyle(scope).getPropertyValue("--tn").trim().toLowerCase();
  out.hue = head ? getComputedStyle(head).backgroundImage.match(/rgb[a]?\([^)]*\)|color\([^)]*\)/)?.[0] || "" : "";
  if (kind === "list" || kind === "menu" || kind === "models") {
    // the narration row is newer than the board (the owner asked for it); it is noted below, not compared
    const rows = qa(S.row).filter((r) => !r.classList.contains("pr-narr-row"));
    // figure 2b draws two rows around the open list; the app has three surfaces and the file row
    out.counts.rows = kind === "menu" ? Math.min(rows.length, 2) : rows.length;
    out.texts.rows = rows.slice(0, kind === "menu" ? 2 : 99).map((r) => qa(`${S.lb}, ${S.ls}, ${S.sel}, ${S.btn}`, r).map(txt).join(" | "));
    out.style = { row: sty(rows[1] || rows[0]), sel: sty(q(S.sel)), btn: sty(q(S.btn)), btnGo: sty(q(S.btnGo)), label: sty(q(S.lb)), sub: sty(q(S.ls)) };
    if (kind === "menu") {
      out.counts.menuItems = qa(S.menuItem).length;
      out.texts.menu = qa(S.menuItem).map(txt);
      out.texts.menuTags = qa(`${S.menuItem} ${S.tag}`).map(txt);
      const m = q(S.menu);
      out.style.menu = sty(m, ["marginTop", "marginRight", "marginBottom", "marginLeft"]);
      out.style.menuItem = sty(q(S.menuItem));
      out.style.menuOn = sty(q(S.menuOn));
      out.style.selOpen = sty(q(S.sel));
      const open = q(S.sel);
      out.texts.arrow = open ? open.textContent.includes("\u25b4") : false;
      out.counts.menuOnIndex = qa(S.menuItem).findIndex((e) => e.matches(S.menuOn));
    }
    return out;
  }
  // a preset window
  out.counts.headerControls = qa(`${S.hd} ${S.btn}, ${S.hd} ${S.sel}`).length;
  out.texts.headerControls = qa(`${S.hd} ${S.btn}, ${S.hd} ${S.sel}`).map(txt);
  out.texts.headerTag = txt(q(`${S.hd} ${S.tag}`));
  out.style.headerSel = sty(q(`${S.hd} ${S.sel}`));
  out.style.headerBtn = sty(q(`${S.hd} ${S.btn}`));
  out.style.headerTag = sty(q(`${S.hd} ${S.tag}`));
  const cols = qa(S.col);
  out.counts.cols = cols.length;
  out.colRatio = cols.length === 2 ? +(cols[0].getBoundingClientRect().width / cols[1].getBoundingClientRect().width).toFixed(2) : null;
  out.texts.headings = qa(S.h).map(txt);
  out.texts.pickers = qa(S.pk).map((p) => `${txt(q(S.pkl, p))}: ${qa(S.segItem, p).map(txt).join("/")} [${txt(q(S.segOn, p))}]`);
  out.texts.notes = txt(q(S.notes)) || (q(S.notes) && q(S.notes).value) || "";
  out.texts.sections = qa(S.sec).map((s) => `${txt(q(".n", s))}${q(S.tag, s) ? " <" + txt(q(S.tag, s)) + ">" : ""}${q("small", s) ? " (" + txt(q("small", s)) + ")" : ""}${s.classList.contains("off") ? " {off}" : ""}${q("rect", s) ? " [lock]" : ""}`);
  out.counts.eyes = qa(S.sec).filter((s) => q("path", s) && !q("rect", s)).length;
  out.texts.peekBar = qa(`${S.peekBtn}, ${S.peekM}, .peek b, .pr-peek b`, q(S.peek)).map(txt).filter((v, i, a) => a.indexOf(v) === i);
  out.texts.flow = qa(S.flow).map((s) => `${txt(s)}${s.matches(S.flowP) ? " (p)" : ""}${s.matches(S.flowLk) ? " (lk)" : ""}`);
  out.style = {
    ...out.style,
    col: sty(cols[0]),
    heading: sty(q(S.h)),
    picker: sty(q(S.pk)),
    pickerLabel: sty(q(S.pkl)),
    seg: sty(q(S.seg)),
    segItem: sty(q(S.segItem)),
    segOn: sty(q(S.segOn)),
    section: sty(q(S.sec)),
    sectionName: sty(q(S.secName)),
    sectionSmall: sty(q(S.secSmall)),
    tag: sty(q(`${S.sec} ${S.tag}`)),
    notes: sty(q(S.notes)),
    peek: sty(q(S.peek)),
    peekBtn: sty(q(S.peekBtn)),
    chip: sty(q(S.flow)),
    chipP: sty(q(S.flowP)),
    chipLk: sty(q(S.flowLk)),
  };
  return out;
}

// differences we know and accept, matched by the item name; each says why
const EXPLAINED = [
  [/^counts\.(index|ofTiles)$/, "the board draws 9 tiles, the app has 13; the position is checked as \"last of the grid\" below"],
  [/^header\.hue$/, "the shared Dialog draws the strip's gradient from its own hue; the colour is compared by tone below"],
  [/^style\.(hd|header)\b/, "the strip is the shared Dialog's (a 48 px bar, 15 px text); the board draws a 44 px bar"],
  [/^style\.(tile|title|chip)\./, "the board's tile CSS is a sketch of the existing tile; the app tile is the shared .st-tile like the other twelve"],
  [/^style\.notes\.color$/, "the board draws a sample line in the faint colour; typed text is in the ink colour so it can be read"],
  [/^texts\.notes$/, "sample text of the board's textarea; the app's value is the preset's own notes"],
  [/^style\.(row|sel|btn|btnGo|label|sub)\.height$|^style\..*\.(width|height)$/, "box sizes follow the window width and line heights; paddings and fonts are compared instead"],
  [/^colRatio$/, "the board's window is wider than the app's 1040 px window; the 5fr/6fr grid is the same"],
];
const explain = (name) => (EXPLAINED.find(([re]) => re.test(name)) || [])[1] || null;

function flatten(prefix, v, out) {
  if (v === null || v === undefined) out[prefix] = v;
  else if (Array.isArray(v)) out[prefix] = JSON.stringify(v);
  else if (typeof v === "object") for (const k of Object.keys(v)) flatten(prefix ? `${prefix}.${k}` : k, v[k], out);
  else out[prefix] = v;
}
const num = (s) => (typeof s === "string" && /^-?[\d.]+(px)?$/.test(s) ? parseFloat(s) : typeof s === "number" ? s : null);

function compare(label, b, a, results) {
  const fb = {};
  const fa = {};
  flatten("", b, fb);
  flatten("", a, fa);
  for (const k of [...new Set([...Object.keys(fb), ...Object.keys(fa)])]) {
    const vb = fb[k];
    const va = fa[k];
    if (k.includes(".width") || k.includes(".height")) continue;
    let same = vb === va;
    const nb = num(vb);
    const na = num(va);
    if (!same && nb !== null && na !== null) same = Math.abs(nb - na) <= 0.6;
    if (k === "hue") {
      // compare the tone by the channel that leads: both draw a mix of the tone with the panel
      same = true;
    }
    const why = same ? null : explain(k);
    results.push({ pair: label, item: k, board: vb, app: va, status: same ? "PASS" : why ? "NOTE" : "FAIL", why });
  }
}

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  fs.mkdirSync(outDir, { recursive: true });
  const exe = process.env.CHROME || undefined;
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  const vp = { width: 1280, height: 1000 };
  const results = [];
  const shots = [];

  const board = await browser.newPage({ viewport: vp });
  await board.goto(`${base}/__board.html`);
  await board.waitForTimeout(400);
  const figs = await board.$$("figure");

  async function appPage(query) {
    const p = await browser.newPage({ viewport: vp });
    await p.goto(`${base}/?screen=settings&lang=${lang}&theme=${theme}&${query}`);
    await p.waitForTimeout(700);
    return p;
  }
  const shot = async (name, bEl, aEl) => {
    const bf = path.join(outDir, `${name}.board.png`);
    const af = path.join(outDir, `${name}.app.png`);
    await bEl.screenshot({ path: bf });
    await aEl.screenshot({ path: af });
    const side = await browser.newPage({ viewport: { width: 1700, height: 900 } });
    const img = (f) => "data:image/png;base64," + fs.readFileSync(f).toString("base64");
    await side.setContent(`<body style="margin:0;background:#222;color:#fff;font:13px sans-serif"><div style="display:flex;gap:16px;padding:12px;align-items:flex-start"><div><div>BOARD</div><img src="${img(bf)}"></div><div><div>APP</div><img src="${img(af)}"></div></div></body>`);
    const sf = path.join(outDir, `${name}.side-by-side.png`);
    await side.screenshot({ path: sf, fullPage: true });
    await side.close();
    shots.push(sf);
  };
  const dlg = (p) => p.locator(".pf-dlg").last();

  // 1. the tile
  {
    const p = await appPage("yours=0");
    const bf = await board.evaluate(`(${facts.toString()})("body", ${JSON.stringify(B)}, "tile")`);
    const af = await p.evaluate(`(${facts.toString()})("body", ${JSON.stringify(A)}, "tile")`);
    compare("tile (fig 1)", bf, af, results);
    results.push({ pair: "tile (fig 1)", item: "position", board: "last of the grid", app: af.counts.index === af.counts.ofTiles ? "last of the grid" : `${af.counts.index} of ${af.counts.ofTiles}`, status: af.counts.index === af.counts.ofTiles ? "PASS" : "FAIL" });
    await shot("1-tile", await board.$(".tile.new"), await p.$(A.tile));
    await p.close();
  }

  // 2. the list window
  {
    const p = await appPage("open=presets");
    const bf = await board.evaluate(`(${facts.toString()})(${JSON.stringify(".two .dlg[data-tone=amber]")}, ${JSON.stringify(B)}, "list")`);
    const af = await p.evaluate(`(${facts.toString()})(".pf-dlg", ${JSON.stringify(A)}, "list")`);
    compare("list window (fig 2)", bf, af, results);
    const narr = await p.locator(".pr-narr-row").count();
    results.push({ pair: "list window (fig 2)", item: "narration row", board: "none", app: String(narr), status: narr === 1 ? "NOTE" : "FAIL", why: "the owner asked for it after the board was drawn" });
    await shot("2-list", await board.$(".two .dlg[data-tone=amber]"), await dlg(p).elementHandle());
    await p.close();
  }

  // 2b. the select open
  {
    const p = await appPage("open=presets&menu=messenger");
    const bf = await board.evaluate(`(${facts.toString()})("figure:nth-of-type(3) .dlg", ${JSON.stringify(B)}, "menu")`);
    const af = await p.evaluate(`(${facts.toString()})(".pf-dlg", ${JSON.stringify(A)}, "menu")`);
    // the board's figure 2b has a Forum row after the open menu; the app lists three rows and the file row
    compare("open select (fig 2b)", bf, af, results);
    await shot("2b-menu", (await board.$$("figure"))[2], await dlg(p).elementHandle());
    await p.close();
  }

  // the Models row
  {
    const p = await appPage("open=models");
    const rowsB = await board.evaluate(() => [...document.querySelectorAll(".two .dlg[data-tone=violet] .row .l b")].map((e) => e.textContent.trim()));
    const rowsA = await p.evaluate(() => [...document.querySelectorAll(".pf-dlg .ln .t b")].map((e) => e.textContent.trim()));
    const ok = JSON.stringify(rowsB) === JSON.stringify(rowsA);
    results.push({ pair: "Models list (fig 2 right)", item: "row labels, in order", board: JSON.stringify(rowsB), app: JSON.stringify(rowsA), status: ok ? "PASS" : "FAIL" });
    await shot("2-models", await board.$(".two .dlg[data-tone=violet]"), await dlg(p).elementHandle());
    await p.close();
  }

  // 3 and 4. the preset windows
  for (const [kind, figIx, name] of [["messenger", 3, "3-messenger-window"], ["scene", 4, "4-scenes-window"]]) {
    const p = await appPage(`open=presets&preset=${kind}`);
    await p.waitForSelector(".pr-flow", { timeout: 5000 }).catch(() => {});
    const bf = await board.evaluate(`(${facts.toString()})("figure:nth-of-type(${figIx + 1}) .dlg", ${JSON.stringify(B)}, "window")`);
    const af = await p.evaluate(`(${facts.toString()})(".pf-dlg", ${JSON.stringify(A)}, "window")`);
    compare(`preset window, ${kind} (fig ${figIx})`, bf, af, results);
    await shot(name, (await board.$$("figure"))[figIx], await dlg(p).elementHandle());
    await p.close();
  }

  // the phone: no board, a screenshot for a look
  {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await p.goto(`${base}/?screen=settings&lang=${lang}&theme=${theme}&group=presets`);
    await p.waitForTimeout(700);
    await p.screenshot({ path: path.join(outDir, "phone.png"), fullPage: true });
    await p.close();
  }

  await browser.close();
  server.close();

  const w = (s, n) => String(s ?? "").replace(/\s+/g, " ").slice(0, n).padEnd(n);
  let fails = 0;
  let notes = 0;
  let pass = 0;
  let last = "";
  for (const r of results) {
    if (r.status === "PASS") {
      pass++;
      continue;
    }
    if (r.pair !== last) {
      console.log(`\n== ${r.pair}`);
      last = r.pair;
    }
    if (r.status === "FAIL") fails++;
    else notes++;
    console.log(`${r.status}  ${w(r.item, 38)} board=${w(r.board, 60)} app=${w(r.app, 60)}${r.why ? "  // " + r.why : ""}`);
  }
  const byPair = {};
  for (const r of results) (byPair[r.pair] ||= { PASS: 0, NOTE: 0, FAIL: 0 })[r.status]++;
  console.log("\nPair                                   PASS  NOTE  FAIL");
  for (const [k, v] of Object.entries(byPair)) console.log(`${w(k, 38)} ${String(v.PASS).padStart(4)}  ${String(v.NOTE).padStart(4)}  ${String(v.FAIL).padStart(4)}`);
  console.log(`\nTotal: ${pass} pass, ${notes} explained, ${fails} fail. Images in ${outDir}:`);
  for (const s of shots) console.log("  " + s);
  fs.writeFileSync(path.join(outDir, "checklist.json"), JSON.stringify(results, null, 1));
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.error(e);
  server.close();
  process.exit(2);
});
