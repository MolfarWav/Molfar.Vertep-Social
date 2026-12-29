// "Draw with a model" for the character's art: any type (waist-up, avatar-portrait, full-length), any wardrobe, one expression or many in
// one run. Every picture gets the same description of the character (kept per profile, so a later run draws the same person); only the
// framing of the type and the face change (art-prompt.ts). The drawn pictures wait in the dialog; "Use" puts the kept ones into the set
// (the draft; Save keeps them). The avatar-portrait's calm face of the everyday wardrobe is the profile picture, as for an upload.
import { useEffect, useId, useRef, useState } from "react";
import { useT } from "@/i18n/index";
import { PREVIEW } from "@/lib/api";
import { ModelPick } from "@/screens/settings/model-pick";
import { Pick } from "@/screens/settings/controls";
import { Dialog } from "./dialog";
import { ART_EXPRS, artUrl, type ArtExpr, type ArtKind, type ProfileArt } from "./art";
import { KIND_ASPECT, artPrompt, artTags, firstChoice, lookForTags, lookPrompt, wearOf } from "./art-prompt";
import { descriptionToTags, drawPicture, imageOptions, imageStyleOf, listImageModels, type ImageModel } from "./picture-api";
import { readModel, saveModel } from "./picture-dialog";

const LOOK_KEY = "social:art-look.";
const readLook = (id: string): string | null => {
  try {
    return localStorage.getItem(LOOK_KEY + id);
  } catch {
    return null;
  }
};
const saveLook = (id: string, v: string) => {
  try {
    localStorage.setItem(LOOK_KEY + id, v);
  } catch {
    // a convenience only: the description is built again from the profile
  }
};

type Drawn = { url?: string; error?: string; busy?: boolean };

export interface ArtDrawProps {
  profileId: string;
  name: string;
  hue: number;
  about: string;
  interests: string[];
  form: { picture?: string; art?: ProfileArt; adult?: boolean };
  kind: ArtKind;
  /** The wardrobe ("" = everyday). */
  outfit: string;
  /** The title's names of the type and the wardrobe. */
  kindName: string;
  outfitName: string;
  exprName: (e: ArtExpr) => string;
  /** The expression to draw alone (a tile's "Draw again"); none = the empty ones. */
  expr?: ArtExpr;
  phone: boolean;
  /** Puts the kept pictures into the set, all at once. */
  onUse: (drawn: { expr: ArtExpr; url: string }[]) => void;
  onClose: () => void;
}

export function ArtDrawDialog(p: ArtDrawProps) {
  const t = useT();
  const lookId = useId();
  const modelId = useId();
  const [look, setLook] = useState(() => readLook(p.profileId) ?? lookPrompt({ name: p.name, about: p.about, interests: p.interests }));
  const [chosen, setChosen] = useState<Set<ArtExpr>>(() => new Set(firstChoice(p.form, p.kind, p.outfit, p.expr)));
  const [models, setModels] = useState<ImageModel[]>([]);
  const [model, setModel] = useState(readModel);
  const [drawn, setDrawn] = useState<Partial<Record<ArtExpr, Drawn>>>({});
  const [run, setRun] = useState<{ i: number; n: number } | null>(null);
  const stop = useRef(false);
  const alive = useRef(true);
  useEffect(() => () => void (alive.current = false), []);

  useEffect(() => {
    void listImageModels().then((m) => {
      if (alive.current) setModels(m);
    });
  }, []);

  const wear = wearOf(p.form, p.outfit);
  const order = ART_EXPRS.filter((e) => chosen.has(e));
  const ready = ART_EXPRS.filter((e) => drawn[e]?.url);
  const busy = run !== null || ART_EXPRS.some((e) => drawn[e]?.busy);

  const setOne = (e: ArtExpr, d: Drawn) => {
    if (alive.current) setDrawn((cur) => ({ ...cur, [e]: d }));
  };

  /** The prompt maker of one run: a tags model gets the description turned into tags once, so every picture reads the same tags. */
  const promptMaker = async (): Promise<(e: ArtExpr) => string> => {
    if (!PREVIEW && (await imageStyleOf(model)) === "tags") {
      const lookTags = await descriptionToTags(lookForTags(look, wear));
      return (e) => artTags({ lookTags, kind: p.kind, expr: e });
    }
    return (e) => artPrompt({ look, kind: p.kind, expr: e, wear });
  };

  const drawOne = async (e: ArtExpr, make: (e: ArtExpr) => string) => {
    setOne(e, { busy: true });
    try {
      setOne(e, { url: await drawPicture(make(e), model, p.hue, KIND_ASPECT[p.kind]) });
    } catch (err) {
      setOne(e, { error: err instanceof Error ? err.message : String(err) });
    }
  };

  const drawAll = async () => {
    if (busy || order.length === 0 || !look.trim()) return;
    saveLook(p.profileId, look);
    stop.current = false;
    const list = [...order];
    setRun({ i: 1, n: list.length });
    try {
      const make = await promptMaker();
      for (const [i, e] of list.entries()) {
        if (stop.current || !alive.current) break;
        setRun({ i: i + 1, n: list.length });
        await drawOne(e, make);
      }
    } finally {
      if (alive.current) setRun(null);
    }
  };

  const again = async (e: ArtExpr) => {
    if (busy || !look.trim()) return;
    saveLook(p.profileId, look);
    await drawOne(e, await promptMaker());
  };

  const drop = (e: ArtExpr) =>
    setDrawn((cur) => {
      const next = { ...cur };
      delete next[e];
      return next;
    });

  const toggle = (e: ArtExpr) =>
    setChosen((cur) => {
      const next = new Set(cur);
      if (next.has(e)) next.delete(e);
      else next.add(e);
      return next;
    });

  const options = imageOptions(models, model, t("profiles.picture.engineDefault"));
  const pickModel = (v: string) => {
    setModel(v);
    saveModel(v);
  };
  const size = p.phone ? 72 : 84;

  return (
    <Dialog title={t("profiles.artDraw.title", { kind: p.kindName, outfit: p.outfitName })} memo="profiles.artDraw" width={680} sheet={p.phone} onClose={p.onClose}>
      <div className="pf-body ad-body">
        <div className="f f-wide">
          <label htmlFor={lookId} className="lb">{t("profiles.artDraw.look")}</label>
          <textarea id={lookId} className="inp inp-area" rows={4} value={look} disabled={busy} onChange={(e) => setLook(e.target.value)} />
          <div className="ad-row">
            <span className="k">{t("profiles.artDraw.lookHint")}</span>
            <button type="button" className="btn" disabled={busy} onClick={() => setLook(lookPrompt({ name: p.name, about: p.about, interests: p.interests }))}>{t("profiles.artDraw.lookReset")}</button>
          </div>
          {wear && <span className="k">{t("profiles.artDraw.wear", { wear })}</span>}
        </div>
        <div className="f f-wide">
          <div className="ad-row">
            <span className="lb">{t("profiles.artDraw.faces", { n: order.length })}</span>
            <span className="grow" />
            <button type="button" className="btn" disabled={busy} onClick={() => setChosen(new Set(firstChoice(p.form, p.kind, p.outfit)))}>{t("profiles.artDraw.empty")}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setChosen(new Set(ART_EXPRS))}>{t("profiles.artDraw.all")}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => setChosen(new Set())}>{t("profiles.artDraw.none")}</button>
          </div>
          <div className="ad-tiles">
            {ART_EXPRS.map((e) => {
              const d = drawn[e];
              const have = artUrl(p.form, p.kind, e, p.outfit);
              const url = d?.url || have;
              return (
                <div key={e} className={`ad-tile${chosen.has(e) ? " on" : ""}${d?.url ? " fresh" : ""}`}>
                  <label className="ad-pick">
                    <input type="checkbox" checked={chosen.has(e)} disabled={busy} onChange={() => toggle(e)} />
                    {url ? <i className={`sc-th k-${p.kind}`} style={{ width: size, height: size, backgroundImage: `url(${url})` }} aria-hidden="true" /> : <i className="sc-th add" style={{ width: size, height: size }} aria-hidden="true">+</i>}
                    <small>{p.exprName(e)}</small>
                  </label>
                  {d?.busy && <span className="k ad-state"><span className="spin" /> {t("profiles.artDraw.busyOne")}</span>}
                  {d?.url && <span className="k ad-state">{have ? t("profiles.artDraw.replaces") : t("profiles.artDraw.new")}</span>}
                  {d?.error && <span className="form-err ad-state" role="alert">{t("profiles.artDraw.failed", { error: d.error })}</span>}
                  {(d?.url || d?.error) && !busy && (
                    <span className="ad-acts">
                      <button type="button" className="btn" aria-label={t("profiles.artDraw.againFor", { expr: p.exprName(e) })} onClick={() => void again(e)}>{t("profiles.artDraw.again")}</button>
                      {d?.url && <button type="button" className="btn" aria-label={t("profiles.artDraw.dropFor", { expr: p.exprName(e) })} onClick={() => drop(e)}>{t("profiles.artDraw.drop")}</button>}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <div className="f f-wide">
          <span className="lb" id={modelId}>{t("profiles.picture.model")}</span>
          {PREVIEW ? <Pick labelledBy={modelId} value={model} options={options} onChange={pickModel} /> : <ModelPick labelledBy={modelId} value={model} options={options} onChange={pickModel} />}
        </div>
        {order[0] && (
          <details className="ad-prompt">
            <summary>{t("profiles.artDraw.prompt", { expr: p.exprName(order[0]) })}</summary>
            <p className="k">{artPrompt({ look, kind: p.kind, expr: order[0], wear })}</p>
          </details>
        )}
        <p className="k">{t("profiles.artDraw.cost")}</p>
        {run && <div className="pic-busy" aria-live="polite"><span className="spin" /> {t("profiles.artDraw.drawing", { i: run.i, n: run.n })}</div>}
      </div>
      <div className="pf-foot">
        {run && <button type="button" className="btn" onClick={() => (stop.current = true)}>{t("profiles.artDraw.stop")}</button>}
        <span className="grow" />
        <button type="button" className="btn" onClick={p.onClose}>{t(ready.length ? "profiles.picture.discard" : "profiles.picture.close")}</button>
        <button type="button" className={`btn${ready.length ? "" : " cta"}`} disabled={busy || order.length === 0 || !look.trim()} onClick={() => void drawAll()}>
          {t("profiles.artDraw.go", { n: order.length })}
        </button>
        {ready.length > 0 && (
          <button type="button" className="btn cta" disabled={busy} onClick={() => {
            p.onUse(ready.map((e) => ({ expr: e, url: drawn[e]!.url! })));
            p.onClose();
          }}>{t("profiles.artDraw.use", { n: ready.length })}</button>
        )}
      </div>
    </Dialog>
  );
}
