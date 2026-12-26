// The state of one scene on the screen: the scene (loaded now and every 10 s), what is being asked of the model, and the three things the user does:
// say or do something, ask again after a failure, end the scene. A turn shows the user's own line at once and the characters' lines when they arrive.
import { useCallback, useEffect, useRef, useState } from "react";
import { endScene, loadScene, sendTurn, type SceneEntry, type SceneTurn, type SceneView } from "./scene-api";

const POLL_MS = 10000;

export interface SceneState {
  scene: SceneView | null;
  /** A request to the model is out (a turn or the ending). */
  busy: boolean;
  /** "ending" while the summary is being written. */
  doing: "" | "turn" | "ending";
  err: string;
  say: (turn: SceneTurn) => Promise<boolean>;
  retry: () => Promise<void>;
  end: () => Promise<boolean>;
}

export function useScene(id: string): SceneState {
  const [scene, setScene] = useState<SceneView | null>(null);
  const [doing, setDoing] = useState<"" | "turn" | "ending">("");
  const [err, setErr] = useState("");
  const inFlight = useRef(false);
  const alive = useRef(true);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    const s = await loadScene(id);
    if (alive.current && s && !inFlight.current) setScene(s);
  }, [id]);

  useEffect(() => {
    alive.current = true;
    setScene(null);
    setErr("");
    setDoing("");
    void load();
    const timer = setInterval(() => void load(), POLL_MS);
    return () => {
      alive.current = false;
      clearInterval(timer);
    };
  }, [id, load]);

  const ask = async (kind: "turn" | "ending", run: () => Promise<{ error: string; scene: SceneView | null }>, before?: (s: SceneView) => SceneView): Promise<boolean> => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setDoing(kind);
    setErr("");
    if (before) setScene((s) => (s ? before(s) : s));
    const r = await run();
    inFlight.current = false;
    if (!alive.current) return false;
    setDoing("");
    if (r.scene) setScene(r.scene);
    else void load();
    if (r.error) setErr(r.error);
    return !r.error;
  };

  const say = (turn: SceneTurn) => {
    const mine = (s: SceneView): SceneView => {
      const away = turn.away === true;
      if (!turn.say && !turn.do) return { ...s, away, hush: turn.hush === true, suggestEnd: false };
      const e: SceneEntry = { id: "tmp-" + Date.now(), by: "me", name: s.user, hue: 210, picture: "", at: Date.now(), ...(turn.say ? { say: turn.say } : {}), ...(turn.do ? { do: turn.do } : {}), mine: true };
      return { ...s, log: [...s.log, e], turns: s.turns + 1, away, hush: false, watch: false, suggestEnd: false };
    };
    return ask("turn", () => sendTurn(id, turn), mine);
  };
  const retry = async () => {
    await ask("turn", () => sendTurn(id, {}));
  };
  const end = () => ask("ending", () => endScene(id));

  return { scene, busy: doing !== "", doing, err, say, retry, end };
}
