import {annotations, base, id, flag, fraction, object, position, positive} from "../diagram-schema.js";
import {poses} from "../../../src/diagrams/presenter/geometry.js";
export const examPresenter = object(
  {
    type: {const: "examPresenter"},
    name: id,
    ...position,
    pose: {
      enum: poses,
      description: "인물 원화. lecture, seminar, discussion, talk, spin은 교사, pupilA부터 pupilD까지는 뒷모습.",
    },
    height: positive,
    facing: {enum: ["left", "right"]},
    detail: {
      enum: ["auto", "native", "print"],
      description: "이전 파일 호환용. 현재 모든 배율에서 베지어 경로로 출력한다.",
    },
    ink: {type: "string", pattern: "^(#[a-fA-F0-9]{3,4}|#[a-fA-F0-9]{6}([a-fA-F0-9]{2})?|[a-zA-Z]+)$"},
    shading: {...fraction, description: "0은 선화, 1은 원본 명암"},
    texture: flag,
    annotations,
  },
  [...base, "height", "pose"],
);
