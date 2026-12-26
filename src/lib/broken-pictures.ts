// A picture whose file is gone gives way to the letter instead of the browser's broken-file sign: `shown` says whether an address is worth
// drawing, `failed` goes to the image's onError. By address, not by a flag, so a new picture gets its own try.
import { useState } from "react";

export function useBrokenPictures(): { shown: (url: string | undefined) => url is string; failed: (url: string) => void } {
  const [broken, setBroken] = useState<readonly string[]>([]);
  return {
    shown: (url): url is string => !!url && !broken.includes(url),
    failed: (url) => setBroken((b) => (b.includes(url) ? b : [...b, url])),
  };
}
