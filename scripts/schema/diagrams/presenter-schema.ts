import {annotations, base, id, flag, fraction, object, position, positive} from "../diagram-schema.js";
import {poses} from "../../../src/diagrams/presenter/geometry.js";
export const examPresenter = object(
  {
    type: {const: "examPresenter"},
    name: id,
    ...position,
    pose: {
      enum: poses,
      description: "기출 인물 벡터 원화. 교사, 학생, 대화, 방송과 취재, 연설, 동양과 서양의 인물, 일상 동작 중 자세를 고른다.",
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
