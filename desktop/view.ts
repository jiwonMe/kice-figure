import { t } from "../src/i18n/index";
import {Marks, parse, View, type Loader, type Spec} from "vega";
import {expressionInterpreter} from "vega-interpreter";

function localOnly(scope: Spec) {
  for (const source of scope.data ?? []) {
    if ("url" in source) throw Error(t('외부 데이터 주소 대신 data.values에 원자료를 넣으세요.'));
  }
  for (const mark of scope.marks ?? []) {
    if (!Object.hasOwn(Marks, mark.type)) throw Error(t('지원하지 않는 표식입니다. {0}', mark.type));
    if (mark.type === "group") localOnly(mark);
  }
}

// Interpret Vega expressions in both desktop processes. No Function / eval.
export function figureView(spec: Spec, loader: Loader) {
  localOnly(spec);
  return new View(parse(spec, undefined, {ast: true}), {renderer: "none", loader, expr: expressionInterpreter});
}
