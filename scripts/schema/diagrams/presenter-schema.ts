import {annotations, base, id, object, position, positive} from "../diagram-schema.js";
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
      description: "auto는 원본 높이까지 원본 픽셀을 쓰고 그보다 커지면 PDF 확대본을 쓴다.",
    },
    annotations,
  },
  [...base, "height", "pose"],
);
