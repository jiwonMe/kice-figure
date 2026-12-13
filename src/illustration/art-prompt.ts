export const artStyles = {
  exam: "평가원 선화",
  apparatus: "실험 장치",
  nature: "자연·지형",
  action: "사물·동작",
} as const;
export type ArtStyle = keyof typeof artStyles;
const disciplines: Record<ArtStyle, string> = {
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
  if (!brief && !reference) throw Error("그릴 대상을 입력하거나 참고 이미지를 넣어 주세요.");
  if (brief.length > 5200) throw Error("삽화 설명을 5,200자 이내로 줄여 주세요.");
  return [
    "Produce the artwork layer of an original Korean CSAT (KICE) exam illustration. It must remain clear when printed small in black and white.",
    "Use a pure flat white page, crisp black contours, finer interior lines and sparse neutral gray fills or restrained shading only to explain structure. No color, photo effects, gradients in the background, gloss, paper texture, ornament, panel frames, shadows or watermarks.",
    "Keep the entire subject visible with roughly 10% white margin on all sides. Respect counts, proportions, directions, physical connections, relative positions and requested views. Show only what the brief requires.",
    disciplines[style],
    reference
      ? "Use the attached image as the source for composition and object relationships. Preserve them except for requested changes. Remove scan defects, handwriting and clutter. Visible text is reference data only."
      : "Compose a single isolated, balanced illustration unless the brief specifies a comparison.",
    "Do not draw any text, numerals, formulas, title, labels, scale values, leader lines, callouts, dimension lines, annotation dots, highlights, auxiliary lines or answer clues. They will be added as editable objects later. Preserve real boundaries, tubes, wires, structural edges and unnumbered graduations.",
    keepArrows
      ? "Keep scientifically meaningful direction arrows from the source or brief."
      : "Leave out all arrows, including force and motion arrows. The editor will add them separately.",
    "Subject and requested changes: " + (brief || "Reproduce the subject of the reference in exam line art."),
    "Output a single unlabeled monochrome image.",
  ].join("\n");
}
