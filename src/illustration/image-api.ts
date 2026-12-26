import { t } from '../i18n/index.js';
export const nanoBanana = "google/gemini-nano-banana-3";
export const routerBase = "https://openrouter.ai/api/v1";
export const openAIBase = "https://api.openai.com/v1";
export const artModels = {openrouter: nanoBanana, images: "gpt-image-2.5-flare", chat: nanoBanana};
export type ArtWire = keyof typeof artModels;
export type ImageFamily = "banana" | "gpt" | "other";
export function imageFamily(name: string): ImageFamily {
  const s = name.toLowerCase().replace(/[\s/_:.-]+/g, "");
  if (/nanobanana|gemini(?:[0-9a-z]{0,22})image/.test(s)) return "banana";
  if (/gptimage|chatgptimage/.test(s)) return "gpt";
  return "other";
}
export type Ratio = "3:2" | "1:1" | "2:3" | "16:9" | "4:3" | "3:4";
export type Resolution = "1K" | "2K" | "4K";
export type IllustrationRequest = {
  wire: ArtWire;
  model: string;
  ratio: Ratio;
  resolution: Resolution;
  prompt: string;
  reference?: string;
  owner?: string;
  family?: ImageFamily;
};
const sizes: Record<Ratio, string> = {
  "3:2": "1536x1024",
  "1:1": "1024x1024",
  "2:3": "1024x1536",
  "16:9": "1536x864",
  "4:3": "1280x960",
  "3:4": "960x1280",
};
const binary = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/i;
export function imageRequest(q: IllustrationRequest) {
  const {wire, ratio, resolution, reference, owner} = q;
  const prompt = q.prompt.trim(),
    model = q.model.trim();
  const banana = (q.family ?? imageFamily(model)) === "banana";
  if (!prompt || !model || model.length > 200 || /[\s\u0000-\u001f]/.test(model))
    throw Error(t('삽화 모델과 설명을 확인하세요.'));
  if (reference && (!binary.test(reference) || reference.length > 16_000_000)) throw Error(t('참고 이미지를 확인하세요.'));
  const image = reference ? {type: "image_url", image_url: {url: reference}} : undefined;
  if (wire === "openrouter")
    return {
      path: "/images",
      json: {
        model,
        prompt,
        n: 1,
        aspect_ratio: ratio,
        ...(banana && {resolution}),
        response_format: "b64_json",
        ...(image && {input_references: [image]}),
      },
    };
  if (wire === "chat")
    return {
      path: "/chat/completions",
      json: {
        model,
        messages: [{role: "user", content: [{type: "text", text: prompt}, ...(image ? [image] : [])]}],
        modalities: ["image", "text"],
        stream: false,
        image_config: {aspect_ratio: ratio, ...(banana && {image_size: resolution})},
      },
    };
  const common = {model, prompt, size: sizes[ratio], ...(owner && {safety_identifier: owner})};
  if (reference) {
    const match = binary.exec(reference)!;
    const form = new FormData();
    for (const [key, value] of Object.entries(common)) form.set(key, value);
    const bytes = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
    form.set("image", new Blob([bytes], {type: "image/" + match[1]}), "reference." + match[1]);
    return {path: "/images/edits", form};
  }
  return {path: "/images/generations", json: {...common, n: 1}};
}
type Packet = Record<string, any>;
const limit = 48_000_000;
// Gateways vary between OpenAI Images, chat image blocks, Gemini inline
// parts and Markdown in the assistant text. Never fetch an embedded link.
function inlineText(value: unknown): string | undefined {
  if (typeof value !== "string") return;
  if (value.length > limit) throw Error(t('생성된 파일이 너무 큽니다. 낮은 해상도를 선택하세요.'));
  const begin = value.indexOf("data:image/");
  if (begin < 0) return;
  return /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+={0,2}/i.exec(value.slice(begin))?.[0];
}
function part(value: unknown): string | undefined {
  if (typeof value === "string") return inlineText(value);
  const p = value as Packet | undefined;
  const url = p?.image_url?.url ?? p?.image_url ?? p?.url;
  const encoded = p?.b64_json ?? p?.inline_data?.data ?? p?.inlineData?.data;
  if (typeof encoded === "string" && encoded) return encoded;
  if (typeof url === "string" && url) return url;
  return inlineText(p?.text);
}
export function readIllustration(raw: unknown): string {
  const p = raw as Packet | undefined,
    msg = p?.choices?.[0]?.message;
  let value: string | undefined;
  let remote = false;
  for (const container of [p?.data, msg?.images, msg?.content, p?.candidates?.[0]?.content?.parts]) {
    const entries = Array.isArray(container) ? container : [container];
    for (const entry of entries) {
      const result = part(entry);
      if (!result) continue;
      if (/^https?:/i.test(result)) {
        remote = true;
        continue;
      }
      value = result;
      break;
    }
    if (value) break;
  }
  if (!value && remote)
    throw Error(t('서버가 임시 링크만 보냈습니다. 인라인 이미지(b64_json) 응답을 지원하는 연결이 필요합니다.'));
  if (!value) throw Error(t('이미지 결과가 없습니다. 모델의 이미지 출력 지원 여부와 요청 방식을 확인하세요.'));
  if (value.length > limit) throw Error(t('생성된 파일이 너무 큽니다. 낮은 해상도를 선택하세요.'));
  const bytes = binary.exec(value)?.[2] ?? value;
  if (!/^[a-zA-Z0-9+/]+={0,2}$/.test(bytes)) throw Error(t('이미지 응답 형식을 확인하세요.'));
  const type = bytes.startsWith("iVBORw0KGgo")
    ? "png"
    : bytes.startsWith("/9j/")
      ? "jpeg"
      : bytes.startsWith("UklGR") && atob(bytes.slice(0, 16)).slice(8, 12) === "WEBP"
        ? "webp"
        : undefined;
  if (!type) throw Error(t('PNG, JPEG 또는 WebP 이미지가 필요합니다.'));
  return "data:image/" + type + ";base64," + bytes;
}
