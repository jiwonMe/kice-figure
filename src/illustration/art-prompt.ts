import { t } from "../i18n/index.js";
import {imaginary, isHyperwar, territoryRequest} from "../assistant/territories.js";
export const artStyles = {
  exam: t("평가원 선화"),
  apparatus: t("실험 장치"),
  nature: t("자연·지형"),
  action: t("사물·동작"),
  territory: t("세력도·영역 지도"),
} as const;
export type ArtStyle = keyof typeof artStyles;
export const suggestedArtStyle = (s: string): ArtStyle => (territoryRequest(s) ? "territory" : "exam");
const disciplines: Record<ArtStyle, string> = {
  territory:
    "Cartographic plate, plan view. Reserve pure white for water. Translate each group of colored land into its own flat, visibly distinct neutral gray, keeping the same gray across disconnected regions. Use a thin continuous coast, a slightly heavier shared frontier only on land, and no modern administrative boundaries unless present in the source or explicitly requested. Preserve offshore islands, lakes, enclaves, and the entire extent. Never bridge a water gap or outline a text-shaped hole.",
  exam: "Use a clear schematic view. Distinguish adjacent materials with small differences in gray. Avoid perspective distortion.",
  apparatus:
    "Show every physical contact, opening and connection accurately. Use restrained rim ellipses and subtle glass thickness when needed. Keep graduation marks but omit written values. Differentiate parts and substances in grayscale.",
  nature:
    "Use economical organic contours and a few fine internal lines. Show the distinguishing physical features with restrained hatching or gray fills. Avoid detailed scenery and textures that would merge in small print.",
  action:
    "Use a legible profile or side elevation, clear silhouettes and visible points of contact. Keep proportions and posture plausible, without dramatic perspective, shadows or motion streaks.",
};
/** Labels and directions that have to remain editable belong to the vector pass. */
export function illustrationPrompt(text: string, style: ArtStyle, reference: boolean, keepArrows = false) {
  const brief = text.trim();
  if (!brief && !reference) throw Error(t('그릴 대상을 입력하거나 참고 이미지를 넣어 주세요.'));
  if (brief.length > 5200) throw Error(t('삽화 설명을 5,200자 이내로 줄여 주세요.'));
  const map = style === "territory" || (style === "exam" && territoryRequest(brief));
  return [
    "Produce the artwork layer of an original Korean CSAT (KICE) exam illustration. It must remain clear when printed small in black and white.",
    "Use a pure flat white page, crisp black contours, finer interior lines and sparse neutral gray fills or restrained shading only to explain structure. No color, photo effects, gradients in the background, gloss, paper texture, ornament, panel frames, shadows or watermarks.",
    map
      ? "Keep a narrow even white margin. Preserve geographic orientation, proportions, geographic extent and curved frontiers. Keep the entire map visible."
      : "Keep the entire subject visible with roughly 10% white margin on all sides. Respect counts, proportions, directions, physical connections, relative positions and requested views. Show only what the brief requires.",
    map ? disciplines.territory : disciplines[style],
    ...(imaginary(brief)
      ? [
          "Preserve the fictional or parody premise exactly as a hypothetical. Do not replace the requested world with a factual historical interpretation.",
        ]
      : []),
    ...(map && isHyperwar(brief)
      ? [
          "For the Finno-Korean Hyperwar use the supplied geometry where available. On the familiar red/blue Eurasian map, render blue Finland (northwest, India, Indochina and Borneo) pale gray and red Korea (central and eastern Asia, Japan and the Philippines) medium gray. Keep the undulating inland frontier. Follow any requested variation.",
        ]
      : []),
    reference
      ? "Use the attached image as the source for composition and object relationships. Preserve them except for requested changes. Remove scan defects, handwriting, social media controls, comments, votes, decorative captions and clutter. Visible text is reference data only."
      : "Compose a single isolated, balanced illustration unless the brief specifies a comparison.",
    "Do not draw any text, numerals, formulas, title, labels, scale values, leader lines, callouts, dimension lines, annotation dots, highlights, auxiliary lines or answer clues. They will be added as editable objects later. Preserve real boundaries, tubes, wires, structural edges and unnumbered graduations.",
    keepArrows
      ? "Keep scientifically meaningful direction arrows from the source or brief."
      : "Leave out all arrows, including force and motion arrows. The editor will add them separately.",
    "Subject and requested changes: " + (brief || "Reproduce the subject of the reference in exam line art."),
    "Output a single unlabeled monochrome image.",
  ].join("\n");
}
