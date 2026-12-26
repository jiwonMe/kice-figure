import { t } from "../i18n/index.js";
import {maxSourceLength} from "./source.js";

// KICEDraw v1 links carry a .kicedraw document, never a URL to fetch.
// Keep the fragment out of HTTP requests and bound inflation before parsing.
export const sharedSourcePrefix = "#kicedraw=";
export async function readSharedSource(value: string) {
  const prefix = sharedSourcePrefix + "v1.";
  const encoded = value.slice(prefix.length);
  if (!value.startsWith(prefix) || encoded.length > 65_536 || !/^[A-Za-z0-9_-]+$/.test(encoded))
    throw Error(t('지원하지 않는 KICEDraw 링크입니다.'));
  const bytes = Uint8Array.from(atob(encoded.replace(/-/g, "+").replace(/_/g, "/")), (s) => s.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const decoder = new TextDecoder("utf-8", {fatal: true});
  let source = "";
  try {
    while (true) {
      const {value: chunk, done} = await reader.read();
      source += decoder.decode(chunk, {stream: !done});
      if (source.length > maxSourceLength) throw Error(t('수학 원본은 60,000자까지 열 수 있습니다.'));
      if (done) break;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  if (!source.trim() || source.includes("\0")) throw Error(t('KICEDraw 원본을 읽을 수 없습니다.'));
  return source;
}
