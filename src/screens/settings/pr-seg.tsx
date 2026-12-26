// The small segmented control of Settings > Presets (arrow keys move the choice).
import { useRef } from "react";
import type { Opt } from "./controls";

export function PrSeg({ options, value, onChange, labelledBy }: { options: Opt<string>[]; value: string; onChange: (v: string) => void; labelledBy: string }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const go = (i: number) => {
    const o = options[(i + options.length) % options.length]!;
    onChange(o.value);
    refs.current[(i + options.length) % options.length]?.focus();
  };
  return (
    <span className="pr-seg" role="radiogroup" aria-labelledby={labelledBy}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowDown") (e.preventDefault(), go(i + 1));
            else if (e.key === "ArrowLeft" || e.key === "ArrowUp") (e.preventDefault(), go(i - 1));
          }}
        >
          {o.label}
        </button>
      ))}
    </span>
  );
}
