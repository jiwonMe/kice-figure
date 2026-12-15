import {DiagramPainter} from "../../graphics/diagram.js";
import type {ExamPresenterMark} from "./types.js";
import {presenterLayout} from "./geometry.js";
import {printPortrait} from "./presenter-store.js";
export function examPresenter(m: ExamPresenterMark) {
  const q = presenterLayout(m);
  const p = new DiagramPainter(1);
  const art = (q.print && printPortrait(m.pose)) || q.source;
  const url = "data:image/png;base64," + (q.mirrored ? art.reflected : art.normal);
  p.marks.push({
    type: "image",
    encode: {
      update: {
        x: {value: 0},
        y: {value: 0},
        width: {value: q.width},
        height: {value: m.height},
        aspect: {value: false},
        url: {value: url},
        description: {value: q.source.title},
      },
    },
  });
  p.annotate(m.annotations);
  return p.group(m);
}
