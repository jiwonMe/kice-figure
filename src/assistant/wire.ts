import { t } from "../i18n/index.js";
import type {Completion, ModelChoice, Wire} from "./protocol.js";
type Packet = Record<string, any>;
export class ProviderError extends Error {
  constructor(
    readonly kind: "limit" | "login" | "response" | "request" | "unavailable" | "interrupted" | "image" | "unknown",
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}
// Provider error strings can contain snippets of the user's key or input. Only
// return locally authored diagnostics, even when the upstream echoes a payload.
export function providerProblem(status: number, code = "") {
  if (status === 429 || /quota|(?:usage|rate)_limit/i.test(code))
    return new ProviderError(
      "limit",
      t('사용량이나 요청 한도에 도달했습니다. 사용량을 확인한 뒤 다시 시도하세요.'),
      status,
    );
  if (status === 401 || status === 403 || /auth|login_required/i.test(code))
    return new ProviderError("login", t('인증이나 모델 사용 권한을 확인해 주세요.'), status);
  if (status === 404 || /model_not_found/.test(code))
    return new ProviderError("request", t('서버 주소와 모델 이름을 확인해 주세요.'), status);
  if (status === 413 || /context_length|max_tokens|length_limit|too_large/.test(code))
    return new ProviderError(
      "request",
      t('입력이 너무 큽니다. 참고 도판 수를 줄이거나 레이어를 골라 다시 시도하세요.'),
      status,
    );
  if (/response_format|text\.format|json_schema|json_object|structured_outputs/i.test(code))
    return new ProviderError(
      "request",
      t('서버가 요청한 응답 형식을 거절했습니다. AI 연결 설정에서 응답 형식을 ‘프롬프트만 사용’으로 바꿔 주세요.'),
      status,
    );
  if (/image|vision|modalit/i.test(code))
    return new ProviderError("image", t('이미지를 입력받는 모델로 변경해 주세요.'), status);
  if (status >= 500)
    return new ProviderError("unavailable", t('AI 서버가 응답하지 않습니다. 잠시 후 다시 시도하세요.'), status);
  if (status >= 400)
    return new ProviderError(
      "request",
      t('요청이 거절되었습니다. API 방식과 이미지 입력 지원 여부를 확인하세요. (HTTP {0})', status),
      status,
    );
  return new ProviderError("response", t('모델이 응답을 완료하지 못했습니다. 설정을 확인한 뒤 다시 시도하세요.'), status);
}
export function parseModels(obj: Packet, plan = false): ModelChoice[] {
  const data = plan ? obj?.models : (obj?.data ?? obj?.models);
  if (!Array.isArray(data)) return [];
  return data
    .flatMap((r) => {
      const id = plan ? r?.slug : (r?.id ?? r?.slug ?? r);
      return typeof id === "string" && id.length <= 200 && (!plan || r.visibility === "list")
        ? [{id, label: typeof r?.display_name === "string" ? r.display_name.slice(0, 200) : id}]
        : [];
    })
    .slice(0, 3000);
}

const text = (v: unknown) => (typeof v === "string" ? v : Array.isArray(v) ? v.map((s) => s?.text ?? "").join("") : "");
function finalText(data: Packet) {
  return (
    text(data.choices?.[0]?.message?.content) ||
    text(data.output_text) ||
    (Array.isArray(data.output)
      ? data.output
          .filter((o: Packet) => o.type === "message")
          .map((o: Packet) => text(o.content))
          .join("")
      : "")
  );
}
function packet(s: string): Packet {
  try {
    const obj = JSON.parse(s);
    if (obj && typeof obj === "object") return obj;
  } catch {}
  throw new ProviderError("response", t('서버 응답이 올바른 JSON 형식이 아닙니다.'));
}
export async function checkResponse(response: Response) {
  if (response.ok) return;
  let code = "";
  try {
    const body = (await response.json()) as Packet;
    code = String(body?.error?.code ?? body?.error?.type ?? "") + " " + String(body?.error?.param ?? "");
  } catch {}
  throw providerProblem(response.status, code);
}
const incomplete = () =>
  new ProviderError("interrupted", t('모델 답변이 도중에 끊겼습니다. 마지막으로 확인한 버전은 유지됩니다.'));
/** Consume SSE split across arbitrary byte boundaries, including partial UTF-8.
 * Progress only exposes a character count. Never surface reasoning events. */
export async function readCompletion(
  response: Response,
  wire: Wire,
  progress?: (n: number) => void,
  requireCompleted = false,
): Promise<Completion> {
  await checkResponse(response);
  if (!response.body) throw incomplete();
  let answer = "",
    input = 0,
    output = 0,
    terminal = false,
    ended = false,
    bytes = 0;
  function update(data: Packet, stream: boolean) {
    const record = data.response ?? data;
    if (
      data.error ||
      ["response.failed", "response.incomplete", "error"].includes(data.type) ||
      ["failed", "incomplete"].includes(record.status)
    )
      throw providerProblem(
        0,
        data.error?.code ?? record.error?.code ?? record.incomplete_details?.reason ?? data.code ?? "",
      );
    const usage = record.usage;
    if (usage) {
      input = Number(usage.input_tokens ?? usage.prompt_tokens) || input;
      output = Number(usage.output_tokens ?? usage.completion_tokens) || output;
    }
    const before = answer.length;
    if (!stream) {
      answer = finalText(data);
      terminal = !requireCompleted;
    } else if (wire === "chat") {
      const choice = data.choices?.[0];
      if (choice?.finish_reason === "length" || choice?.finish_reason === "content_filter") throw incomplete();
      answer += text(choice?.delta?.content ?? choice?.message?.content);
      if (choice?.finish_reason) terminal = true;
    } else if (data.type === "response.output_text.delta") answer += text(data.delta);
    else if (data.type === "response.completed") {
      answer = finalText(record) || answer;
      terminal = true;
    }
    if (answer.length > 360000) throw new ProviderError("response", t('답변이 너무 깁니다. 수정 범위를 줄여주세요.'));
    if (answer.length !== before) progress?.(answer.length);
  }
  let buffer = "",
    stream: boolean | undefined = response.headers.get("content-type")?.includes("text/event-stream")
      ? true
      : undefined;
  const reader = response.body.getReader(),
    decoder = new TextDecoder();
  function onBlock(block: string) {
    const content = block
      .split(/\r?\n/)
      .filter((s) => s.startsWith("data:"))
      .map((s) => s.slice(5).trimStart())
      .join("\n")
      .trim();
    if (!content) return;
    if (content === "[DONE]") {
      ended = true;
      return;
    }
    update(packet(content), true);
  }
  try {
    while (!ended) {
      const {value, done} = await reader.read();
      bytes += value?.length ?? 0;
      if (bytes > 5_000_000) throw new ProviderError("response", t('응답 크기가 제한을 넘었습니다.'));
      buffer += decoder.decode(value, {stream: !done});
      if (stream === undefined && buffer.trimStart().length) stream = !/^[\[{]/.test(buffer.trimStart());
      if (stream) {
        const blocks = buffer.split(/\r?\n\r?\n/);
        buffer = blocks.pop() ?? "";
        for (const b of blocks) onBlock(b);
      }
      if (done) {
        if (!stream) update(packet(buffer), false);
        else if (buffer.trim()) onBlock(buffer);
        break;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  if (!terminal && !(wire === "chat" && ended)) throw incomplete();
  if (!answer.trim())
    throw new ProviderError(
      "response",
      t('모델에서 도판 답변을 받지 못했습니다. 이미지와 텍스트를 지원하는 모델을 선택해 주세요.'),
    );
  return {text: answer, ...(input ? {input} : {}), ...(output ? {output} : {})};
}
