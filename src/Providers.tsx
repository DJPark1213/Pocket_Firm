import { invoke } from "@tauri-apps/api/core";
import { useState, useEffect, useRef } from "react";
import "./providers.css";

const names = {
  openrouter: "OpenRouter",
  openai: "OpenAI",
  anthropic: "Anthropic",
};
type Provider = keyof typeof names;
type Choice = { provider: Provider; model: string };
type Connection = {
  provider: Provider;
  health: string;
  models: string[];
  checked?: number;
  employees?: number;
  assignments?: number;
};
type Data = { connections: Connection[]; defaultModel: Choice | null };
type Request =
  | { kind: "list" | "clearDefault" }
  | { kind: "save"; provider: Provider; key: string }
  | { kind: "disconnect" | "check"; provider: Provider }
  | ({ kind: "defaultModel" } & Choice);
const call = (request: Request) => invoke<Data>("providers", { request });

export default function Providers({ ko }: { ko: boolean }) {
  const l = (en: string, kr: string) => (ko ? kr : en);
  const [data, load] = useState<Data>();
  const [edit, show] = useState<Provider>();
  const [remove, confirm] = useState<Provider>();
  const [busy, working] = useState(false);
  const [error, warn] = useState("");
  const [choice, choose] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const messages: Record<string, string> = {
    disconnected: l("No key", "키 없음"),
    unchecked: l("Key saved · Not checked", "키 저장됨 · 미확인"),
    verified: l("Verified", "확인됨"),
    invalid: l("Key rejected", "키 거부됨"),
    missing: l("Key missing on this device", "이 기기에 키 없음"),
    vault: l(
      "Windows Credential Manager unavailable",
      "Windows 자격 증명 관리자를 사용할 수 없습니다",
    ),
    network: l(
      "Connection failed. Check network and retry.",
      "연결 실패. 네트워크를 확인하고 다시 시도하세요.",
    ),
    response: l("Model list unavailable", "모델 목록을 가져올 수 없습니다"),
    denied: l("Access denied", "접근 거부됨"),
    limited: l(
      "Rate limited. Try later.",
      "요청 제한. 나중에 다시 시도하세요.",
    ),
    format: l(
      "Enter a valid API key without spaces.",
      "공백이 없는 올바른 API 키를 입력하세요.",
    ),
    stale: l(
      "Key changed during check. Refresh settings.",
      "확인 중 키가 변경되었습니다. 설정을 다시 여세요.",
    ),
    cleanup: l(
      "Remove the old PocketFirm credential in Windows Credential Manager.",
      "Windows 자격 증명 관리자에서 기존 PocketFirm 키를 삭제하세요.",
    ),
    model: l(
      "Check this model’s connection again.",
      "모델 연결을 다시 확인하세요.",
    ),
  };
  useEffect(() => {
    let live = true;
    call({ kind: "list" })
      .then((v) => {
        if (live) load(v);
      })
      .catch(() => {
        if (live) warn("storage");
      });
    return () => {
      live = false;
    };
  }, []);
  async function run(action: Request) {
    if (busy) return;
    working(true);
    warn("");
    try {
      load(await call(action));
      show(undefined);
      confirm(undefined);
      choose("");
    } catch (e) {
      warn(String(e));
      if (e === "cleanup" || e === "stale")
        load(await call({ kind: "list" }).catch(() => undefined));
    } finally {
      working(false);
    }
  }
  const current = data?.defaultModel;
  const available =
    data?.connections.filter((c) => c.health === "verified") ?? [];
  const models = available.flatMap((c) =>
    c.models.map((model) => ({ provider: c.provider, model })),
  );
  const active =
    current &&
    models.some(
      (m) => m.model === current.model && m.provider === current.provider,
    );
  return (
    <div className="providers" aria-busy={busy}>
      <p>
        {l(
          "Keys stay in Windows Credential Manager. Check connection contacts only the selected service for metadata. No generation or credit purchases.",
          "키는 Windows 자격 증명 관리자에 저장됩니다. 연결 확인 시 선택한 서비스에 메타데이터만 요청하며 AI 생성이나 크레딧 구매는 없습니다.",
        )}
      </p>
      {error && (
        <p role="status">
          {messages[error] ??
            l(
              "Could not update connections.",
              "연결 정보를 갱신할 수 없습니다.",
            )}
        </p>
      )}
      {!data && !error && <p>{l("Loading…", "불러오는 중…")}</p>}
      {data?.connections.map((c) => {
        const p = c.provider,
          saved = c.health !== "disconnected";
        const description =
          p === "openrouter"
            ? l("Shared gateway", "공유 게이트웨이")
            : l("Direct API", "직접 API");
        return (
          <article key={p}>
            <strong>{names[p]}</strong>{" "}
            <small>
              {description} · {messages[c.health]}
            </small>
            {c.checked && (
              <small>
                {l("Last check", "최근 확인")} ·{" "}
                {new Date(c.checked * 1000).toLocaleString(
                  ko ? "ko-KR" : "en-US",
                )}
              </small>
            )}
            {edit === p ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const key = input.current!.value.trim();
                  input.current!.value = "";
                  void run({ kind: "save", provider: p, key });
                }}
              >
                <label>
                  {names[p]} API {l("key", "키")}
                  <input
                    type="password"
                    ref={input}
                    autoFocus
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={2048}
                    required
                    disabled={busy}
                  />
                </label>
                <div>
                  <button disabled={busy} className="primary">
                    {l("Save key", "키 저장")}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => show(undefined)}
                  >
                    {l("Cancel", "취소")}
                  </button>
                </div>
              </form>
            ) : remove === p ? (
              <>
                <p>
                  {l(
                    "Remove this local key? This does not revoke it at the provider.",
                    "로컬 키를 삭제할까요? 제공자 계정의 키는 유지됩니다.",
                  )}
                </p>
                <small>
                  {l("Linked employees", "연결된 직원")} {c.employees} ·{" "}
                  {l("Assignments", "배정")} {c.assignments}
                </small>
                <div>
                  <button
                    className="fire"
                    disabled={busy}
                    onClick={() => run({ kind: "disconnect", provider: p })}
                  >
                    {l("Remove key", "키 삭제")}
                  </button>
                  <button disabled={busy} onClick={() => confirm(undefined)}>
                    {l("Cancel", "취소")}
                  </button>
                </div>
              </>
            ) : (
              <div>
                <button
                  disabled={busy}
                  aria-label={
                    names[p] +
                    " " +
                    (saved
                      ? l("Replace key", "키 교체")
                      : l("Add key", "키 추가"))
                  }
                  onClick={() => {
                    warn("");
                    confirm(undefined);
                    show(p);
                  }}
                >
                  {saved
                    ? l("Replace key", "키 교체")
                    : l("Add key", "키 추가")}
                </button>
                {saved && (
                  <>
                    <button
                      disabled={busy}
                      onClick={() => run({ kind: "check", provider: p })}
                    >
                      {l("Check connection", "연결 확인")}
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => {
                        show(undefined);
                        confirm(p);
                      }}
                    >
                      {l("Disconnect", "연결 해제")}
                    </button>
                  </>
                )}
              </div>
            )}
          </article>
        );
      })}
      <b>{l("Default employee model", "기본 직원 모델")}</b>
      {current && (
        <p>
          {names[current.provider]} · {current.model}{" "}
          {!active && l("(Unavailable)", "(사용 불가)")}
        </p>
      )}
      {models.length > 0 ? (
        <>
          <select
            aria-label={l("Model", "모델")}
            disabled={busy}
            value={choice}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">{l("Choose a model", "모델 선택")}</option>
            {models.map(({ provider, model }, i) => (
              <option key={i} value={i}>
                {names[provider]} · {model}
              </option>
            ))}
          </select>
          <button
            disabled={busy || !choice}
            onClick={() =>
              run({ kind: "defaultModel", ...models[Number(choice)] })
            }
          >
            {l("Set default", "기본값 지정")}
          </button>
        </>
      ) : (
        <p>
          {l(
            "Check a connection to list models.",
            "연결을 확인하면 모델 목록이 표시됩니다.",
          )}
        </p>
      )}
      {current && (
        <button disabled={busy} onClick={() => run({ kind: "clearDefault" })}>
          {l("Clear default", "기본값 해제")}
        </button>
      )}
      <small>
        {l(
          "Model access and task capabilities require separate verification. Execution is off.",
          "모델 접근과 작업 기능은 별도 검증이 필요합니다. 실행은 비활성 상태입니다.",
        )}
      </small>
    </div>
  );
}
