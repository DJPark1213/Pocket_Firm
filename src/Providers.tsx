import { lookup } from "./modelRates";
import { invoke } from "@tauri-apps/api/core";
import { useState, useEffect, useRef } from "react";
import "./providers.css";

const names = {
  openrouter: "OpenRouter",
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google",
  xai: "xAI",
  meta: "Meta AI",
  typesafe: "TypeSafe",
};
type Provider = keyof typeof names;
type Choice = { provider: Provider; model: string };
type Rates = {
  input: number | null;
  output: number | null;
  request: number | null;
};
type Connection = {
  limits?: Record<string, number>;
  unsupported?: string[];
  retired?: string[];
  prices?: Record<string, Rates>;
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
  | { kind: "save" | "checkAndSave"; provider: Provider; key: string }
  | { kind: "disconnect" | "check"; provider: Provider }
  | ({ kind: "defaultModel" } & Choice);
const call = (request: Request) => invoke<Data>("providers", { request });

const families = [
  { direct: "openai", label: "GPT", prefixes: ["openai/"], color: "#207761" },
  {
    direct: "anthropic",
    label: "Claude",
    prefixes: ["anthropic/"],
    color: "#b45634",
  },
  {
    direct: "google",
    label: "Gemini · Gemma",
    prefixes: ["google/gemini", "google/gemma"],
    color: "#466bc5",
  },
  { direct: "xai", label: "Grok", prefixes: ["x-ai/grok"], color: "#443954" },
  {
    direct: "meta",
    label: "Muse · Llama",
    prefixes: ["meta/muse", "meta-llama/llama"],
    color: "#237cab",
  },
  {
    direct: "typesafe",
    label: "Jev",
    prefixes: ["typesafe/jev"],
    color: "#914d99",
  },
] as const;
export default function Providers({
  ko,
  onChange,
}: {
  ko: boolean;
  onChange?: () => void;
}) {
  const l = (en: string, kr: string) => (ko ? kr : en);
  const [data, load] = useState<Data>();
  const [edit, show] = useState<Provider>();
  const [remove, confirm] = useState<Provider>();
  const [busy, working] = useState(false);
  const [error, warn] = useState("");
  const [choice, choose] = useState("");
  const [selected, select] = useState("");
  const family = families.find((f) => f.direct === selected);
  const [metaFamily, filterMeta] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const messages: Record<string, string> = {
    disconnected: l("No key", "키 없음"),
    unchecked: l("Key saved · Not checked", "키 저장됨 · 미확인"),
    verified: l("Verified", "확인됨"),
    badRequest: l(
      "Provider refused the request. Check the API key and provider.",
      "요청이 거부되었습니다. API 키와 제공자를 확인하세요.",
    ),
    invalid: l(
      "Invalid API key. Check the key and provider.",
      "유효하지 않은 API 키입니다. 키와 제공자를 확인하세요.",
    ),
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
      "Enter a valid API key for this provider. Paste only the key.",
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
      onChange?.();
    }
  }
  const price = modelPrice(data, ko);
  const current = data?.defaultModel;
  const { available, eligible } = catalogFor(data);
  const models = eligible.filter((m) => {
    if (!family) return true;
    const id = m.model.toLowerCase();
    if (
      m.provider === "openrouter"
        ? !family.prefixes.some((prefix) => id.startsWith(prefix))
        : m.provider !== family.direct
    )
      return false;
    if (selected !== "meta") return true;
    const name = id.split("/").pop() ?? "";
    return metaFamily
      ? name.startsWith(metaFamily)
      : name.startsWith("muse") || name.startsWith("llama");
  });
  const active =
    current &&
    eligible.some(
      (m) => m.model === current.model && m.provider === current.provider,
    );
  return (
    <div className="providers" aria-busy={busy}>
      <div className="familyGrid">
        {families.map((f) => (
          <button
            key={f.direct}
            aria-label={names[f.direct]}
            aria-pressed={selected === f.direct}
            disabled={busy || !!edit || !!remove}
            onClick={() => {
              filterMeta("");
              select(selected === f.direct ? "" : f.direct);
              choose("");
              warn("");
            }}
          >
            <i style={{ background: f.color }} />
            <span>
              {names[f.direct]}
              <small>{f.label}</small>
            </span>
          </button>
        ))}
      </div>
      {family && (
        <div className="familyInfo">
          {selected === "meta" && (
            <div className="metaFilters">
              {["", "muse", "llama"].map((v, i) => (
                <button
                  key={v}
                  disabled={busy}
                  aria-pressed={v === metaFamily}
                  onClick={() => {
                    filterMeta(v);
                    choose("");
                  }}
                >
                  {[l("Both", "모두"), "Muse", "Llama"][i]}
                </button>
              ))}
            </div>
          )}
          {selected === "typesafe" && (
            <small>
              {l(
                "Decision checks only. Employee chat is unavailable for Jev.",
                "판단 전용입니다. 직원 채팅에 사용할 수 없습니다.",
              )}
            </small>
          )}
          <button
            disabled={busy || !!edit || !!remove}
            onClick={() => {
              select("");
              choose("");
            }}
          >
            {l("Show all connections", "모든 연결 보기")}
          </button>
        </div>
      )}
      {error && !edit && (
        <p role="status">
          {messages[error] ??
            l(
              "Could not update connections.",
              "연결 정보를 갱신할 수 없습니다.",
            )}
        </p>
      )}
      {!data && !error && <p>{l("Loading…", "불러오는 중…")}</p>}
      <div className="keyList">
        {data?.connections
          .filter(
            (c) =>
              !family ||
              c.provider === "openrouter" ||
              c.provider === family.direct,
          )
          .map((c) => {
            const p = c.provider,
              saved = c.health !== "disconnected";
            const description =
              p === "openrouter"
                ? l("Shared gateway", "공유 게이트웨이")
                : l("Direct API", "직접 API");
            return (
              <div className="keyRow" key={p}>
                <div className="keyInfo">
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
                </div>
                {edit === p ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const key = input.current!.value.trim();
                      input.current!.value = "";
                      const offline =
                        (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                          "value",
                        ) === "offline";
                      void run({
                        kind: offline ? "save" : "checkAndSave",
                        provider: p,
                        key,
                      });
                    }}
                  >
                    <label>
                      {names[p]} API {l("key", "키")}
                      <input
                        type="password"
                        aria-invalid={error === "invalid" || error === "format"}
                        aria-describedby={error ? "key-error" : undefined}
                        onChange={(e) => {
                          const key = e.currentTarget.value.trim();
                          warn(
                            key && !/^[!-~]{12,2048}$/.test(key)
                              ? "format"
                              : "",
                          );
                        }}
                        ref={input}
                        autoFocus
                        autoComplete="off"
                        spellCheck={false}
                        autoCapitalize="none"
                        autoCorrect="off"
                        onPaste={(e) => {
                          const value = e.clipboardData
                            .getData("text/plain")
                            .trim();
                          e.preventDefault();
                          const field = e.currentTarget;
                          field.value = "";
                          if (
                            !/^[!-~]{12,2048}$/.test(value) ||
                            /^[a-z0-9_]*KEY=/i.test(value)
                          ) {
                            warn("format");
                            return;
                          }
                          field.value = value;
                          warn("");
                        }}
                        required
                        disabled={busy}
                      />
                    </label>
                    {error && (
                      <p id="key-error" role="status">
                        {messages[error] ??
                          l(
                            "Could not update this connection.",
                            "연결 정보를 갱신할 수 없습니다.",
                          )}
                      </p>
                    )}
                    <div>
                      <button
                        title={l(
                          "Check the key with " +
                            names[p] +
                            " and save only if the model list is available.",
                          names[p] +
                            "에서 키를 확인하고 모델 목록을 가져온 경우에만 저장합니다.",
                        )}
                        type="submit"
                        disabled={busy}
                        className="primary"
                      >
                        {busy
                          ? l("Working…", "처리 중…")
                          : l("Check & save", "확인 후 저장")}
                      </button>
                      <button
                        title={l(
                          "Save in Windows Credential Manager without contacting the provider.",
                          "제공자에 연결하지 않고 Windows 자격 증명 관리자에 저장합니다.",
                        )}
                        type="submit"
                        value="offline"
                        disabled={busy}
                      >
                        {l("Save key", "키 저장")}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          warn("");
                          show(undefined);
                        }}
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
                      <button
                        disabled={busy}
                        onClick={() => confirm(undefined)}
                      >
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
              </div>
            );
          })}
      </div>{" "}
      {selected === "typesafe" ? (
        <small>
          Jev ·{" "}
          {l(
            "Standard input / output per 1M tokens",
            "표준 입력 / 출력 요금 (토큰 100만 개당)",
          )}{" "}
          · {price({ provider: "typesafe", model: "jev-latest" })}
        </small>
      ) : (
        <>
          <b>{l("Default employee model", "기본 직원 모델")}</b>
          {current && (
            <p>
              {names[current.provider]} · {current.model}{" "}
              {!active &&
                (data?.connections
                  .find((c) => c.provider === current.provider)
                  ?.retired?.includes(current.model)
                  ? l(
                      "(Deprecated · choose a replacement)",
                      "(지원 종료 예정 또는 종료됨 · 다른 모델을 선택하세요)",
                    )
                  : l("(Unavailable)", "(사용 불가)"))}
            </p>
          )}

          <ModelPicker
            key={selected + metaFamily}
            {...{ ko, models, choice, choose, busy, current, data }}
          />
          <button
            disabled={busy || !choice}
            onClick={() =>
              run(
                choice === "none"
                  ? { kind: "clearDefault" }
                  : { kind: "defaultModel", ...models[Number(choice)] },
              )
            }
          >
            {l("Set default", "기본값 지정")}
          </button>
          {models.length === 0 && (
            <p>
              {family &&
              available.some(
                (c) =>
                  c.provider === "openrouter" || c.provider === family.direct,
              )
                ? l(
                    "No matching models in the checked catalog.",
                    "확인한 목록에 해당 모델이 없습니다.",
                  )
                : l(
                    "Check a connection to list models.",
                    "연결을 확인하면 모델 목록이 표시됩니다.",
                  )}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function modelPrice(data: Data | undefined, ko: boolean) {
  const l = (en: string, kr: string) => (ko ? kr : en);
  const price = ({ provider, model }: Choice) => {
    const fetched = data?.connections.find((c) => c.provider === provider)
      ?.prices?.[model];
    const r = fetched ?? lookup(provider, model);
    if (!r) return l("Price unavailable", "가격 정보 없음");
    const usd = (n: number | null, multiplier = 1) =>
      n == null
        ? "—"
        : "$" +
          new Intl.NumberFormat("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 12,
          }).format(Number((n * multiplier).toPrecision(10)));
    const tokens =
      r.input != null || r.output != null
        ? usd(r.input, 1e6) + " / " + usd(r.output, 1e6)
        : "";
    const perRequest =
      r.request != null && r.request > 0
        ? usd(r.request) + l("/request", "/요청")
        : "";
    const long = "long" in r && Array.isArray(r.long) ? r.long : undefined;
    const extra = long
      ? l("Long context", "긴 컨텍스트") +
        " · " +
        usd(long[0]) +
        " / " +
        usd(long[1])
      : "";
    const source = fetched
      ? l("Last provider check", "최근 제공자 확인")
      : l("Standard text rates · 2026-12-29", "표준 텍스트 요금 · 2026-12-29");
    return (
      <span title={[source, extra].filter(Boolean).join(" · ")}>
        {[tokens, perRequest].filter(Boolean).join(" + ") ||
          l("Price unavailable", "가격 정보 없음")}
        {long ? "*" : ""}
        {provider === "google" &&
          model.startsWith("gemma-4-") &&
          r.input === 0 &&
          r.output === 0 &&
          l(" · Free tier only", " · 무료 등급 전용")}
      </span>
    );
  };
  return price;
}
function catalogFor(data?: Data) {
  const available =
    data?.connections.filter((c) => c.health === "verified") ?? [];
  const catalog = available.flatMap((c) =>
    c.models
      .filter((id) => !c.unsupported?.includes(id))
      .map((model) => ({ provider: c.provider, model })),
  );
  const eligible = catalog.filter(
    (m) =>
      m.provider !== "typesafe" &&
      !m.model.toLowerCase().startsWith("typesafe/jev"),
  );
  return { available, eligible };
}
function ModelPicker({
  ko,
  models,
  choice,
  choose,
  busy,
  current,
  data,
}: {
  ko: boolean;
  models: Choice[];
  choice: string;
  choose: (v: string) => void;
  busy: boolean;
  current?: Choice | null;
  data?: Data;
}) {
  const l = (en: string, kr: string) => (ko ? kr : en);
  const price = modelPrice(data, ko);
  const [query, setQuery] = useState("");
  const [route, setRoute] = useState("all");
  const [sort, setSort] = useState("default");
  const [priced, setPriced] = useState(false);
  function resetFilters() {
    setQuery("");
    setRoute("all");
    setSort("default");
    setPriced(false);
  }
  // Keep the original catalog index so filtering never changes a pending selection.
  const words = query.trim().toLowerCase().split(/\s+/);
  const results = models
    .map((m, i) => ({
      m,
      i,
      r:
        data?.connections.find((c) => c.provider === m.provider)?.prices?.[
          m.model
        ] ?? lookup(m.provider, m.model),
    }))
    .filter(({ m, r }) => {
      if (
        route !== "all" &&
        (route === "gateway") !== (m.provider === "openrouter")
      )
        return false;
      if (priced && (r?.input == null || r.output == null)) return false;
      const text = (names[m.provider] + " " + m.model).toLowerCase();
      return words.every((w) => text.includes(w));
    });
  const [key, descending] = sort.split("-");
  const direction = descending ? -1 : 1;
  if (key === "name")
    results.sort((a, b) => direction * a.m.model.localeCompare(b.m.model));
  if (key === "input" || key === "output") {
    results.sort((a, b) => {
      const x = a.r?.[key],
        y = b.r?.[key];
      if (x == null || y == null) return Number(x == null) - Number(y == null);
      return direction * (x - y) || a.i - b.i;
    });
  }
  return (
    <details
      className="modelPicker"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.currentTarget.open = false;
          e.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary aria-label={l("Model", "모델")}>
        {choice === "none" || (!choice && !current) ? (
          <span>{l("None", "없음")}</span>
        ) : choice && models[Number(choice)] ? (
          <>
            <span>
              {names[models[Number(choice)].provider]} ·{" "}
              {models[Number(choice)].model}
            </span>
            <strong>{price(models[Number(choice)])}</strong>
          </>
        ) : (
          <span>{l("Choose a model", "모델 선택")}</span>
        )}
      </summary>
      <div className="modelFilters">
        <input
          onKeyDown={(e) => {
            if (e.key === "Enter") e.preventDefault();
          }}
          type="search"
          aria-label={l("Search models", "모델 검색")}
          placeholder={l("Search model or provider", "모델 또는 제공자 검색")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label={l("Connection type", "연결 유형")}
          value={route}
          onChange={(e) => setRoute(e.target.value)}
        >
          <option value="all">{l("All connections", "모든 연결")}</option>
          <option value="gateway">OpenRouter</option>
          <option value="direct">{l("Direct API", "직접 API")}</option>
        </select>
        <select
          aria-label={l("Sort models", "모델 정렬")}
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="default">{l("Default order", "기본 순서")}</option>
          <option value="name">{l("Name A–Z", "이름 오름차순")}</option>
          <option value="name-desc">{l("Name Z–A", "이름 내림차순")}</option>
          <option value="input">{l("Input cost ↑", "입력 단가 ↑")}</option>
          <option value="input-desc">{l("Input cost ↓", "입력 단가 ↓")}</option>
          <option value="output">{l("Output cost ↑", "출력 단가 ↑")}</option>
          <option value="output-desc">
            {l("Output cost ↓", "출력 단가 ↓")}
          </option>
        </select>
        <label>
          <input
            type="checkbox"
            checked={priced}
            onChange={(e) => setPriced(e.target.checked)}
          />
          {l("Priced only", "가격 있는 모델만")}
        </label>
        <div>
          <small aria-live="polite">
            {results.length} / {models.length}
          </small>{" "}
          <button type="button" onClick={resetFilters}>
            {l("Reset", "초기화")}
          </button>
        </div>
      </div>
      <div
        className="modelMenu"
        key={JSON.stringify([query, route, sort, priced])}
      >
        <small>
          {l(
            "Input / output · USD per 1M tokens",
            "입력 / 출력 · 토큰 100만 개당 USD",
          )}
        </small>
        <button
          type="button"
          disabled={busy}
          aria-pressed={choice === "none" || (!choice && !current)}
          onClick={(e) => {
            choose("none");
            const picker = e.currentTarget.closest("details")!;
            picker.open = false;
            picker.querySelector("summary")?.focus();
          }}
        >
          {l("None", "없음")}
        </button>
        {!results.length && models.length > 0 && (
          <p className="modelEmpty">
            {l("No matching models", "일치하는 모델이 없습니다")}
          </p>
        )}
        {results.map(({ m, i }) => (
          <button
            key={m.provider + ":" + m.model}
            type="button"
            disabled={busy}
            aria-pressed={choice === String(i)}
            onClick={(e) => {
              const picker = e.currentTarget.closest("details")!;
              choose(String(i));
              picker.open = false;
              picker.querySelector("summary")?.focus();
            }}
          >
            <span>
              {m.model}
              <small>{names[m.provider]}</small>
            </span>
            <strong>{price(m)}</strong>
          </button>
        ))}
      </div>
    </details>
  );
}

export type EmployeeAssignment = Choice & { connected: boolean };

export function EmployeeModel({
  ko,
  saved,
  editing,
  readOnly = false,
}: {
  ko: boolean;
  saved?: EmployeeAssignment;
  editing: boolean;
  readOnly?: boolean;
}) {
  const l = (en: string, kr: string) => (ko ? kr : en);
  const [data, setData] = useState<Data>();
  const [failed, setFailed] = useState(false);
  const [override, setOverride] = useState<string>();

  useEffect(() => {
    let live = true;
    if (!readOnly || saved)
      call({ kind: "list" })
        .then((v) => {
          if (live) setData(v);
        })
        .catch(() => {
          if (live) setFailed(true);
        });
    return () => {
      live = false;
    };
  }, [readOnly, saved]);
  const { eligible } = catalogFor(data);
  const original = editing ? saved : data?.defaultModel;
  const index = original
    ? eligible.findIndex(
        (m) => m.provider === original.provider && m.model === original.model,
      )
    : -1;
  const unavailable = !!original && index < 0;
  const choice = override ?? (index < 0 ? "none" : String(index));
  const chosen = eligible[Number(choice)];
  const unchanged = editing && override === undefined;
  const value = unchanged
    ? undefined
    : chosen
      ? { mode: "fixed", ...chosen }
      : { mode: "none" };
  const maximum =
    chosen &&
    data?.connections.find((c) => c.provider === chosen.provider)?.limits?.[
      chosen.model
    ];
  const output = maximum
    ? l("Model maximum per request", "요청당 모델 최대 출력") +
      " · " +
      maximum.toLocaleString() +
      " " +
      l("tokens", "토큰")
    : l(
        "Model maximum per request · limit unverified",
        "요청당 모델 최대 출력 · 한도 미확인",
      );
  const title = l("AI model", "AI 모델");
  const display = original
    ? names[original.provider] + " · " + original.model
    : l("None", "없음");
  const warning = l(
    "Unavailable. Reconnect in Systems or choose another model.",
    "사용 불가. 시스템에서 다시 연결하거나 다른 모델을 선택하세요.",
  );
  if (readOnly)
    return (
      <article className="employeeModel">
        <b>{title}</b>
        <p>{display}</p>
        {!saved && (
          <small role="alert">
            {l(
              "AI not connected. Edit this employee to assign a model.",
              "AI 미연결. 직원 수정에서 모델을 지정하세요.",
            )}
          </small>
        )}
        {chosen && <small>{output}</small>}
        {failed ? (
          <small>{l("Connection status unknown", "연결 상태 확인 불가")}</small>
        ) : (
          data && unavailable && <small>{warning}</small>
        )}
      </article>
    );
  if (!data && !failed)
    return (
      <small role="status">
        <input type="hidden" name="loadingModels" />
        {l("Loading models…", "모델 불러오는 중…")}
      </small>
    );
  return (
    <div className="providers employeeModel modelField">
      <span className="modelLabel">{title}</span>
      {failed ? (
        <p role="status">
          {!editing && (
            <input
              type="hidden"
              name="assignment"
              value={JSON.stringify({ mode: "none" })}
            />
          )}
          {l(
            "Catalog unavailable. Reopen to retry.",
            "목록을 불러오지 못했습니다. 다시 열어 주세요.",
          )}
        </p>
      ) : (
        <>
          {unavailable && override === undefined && (
            <p role="status">
              {display} · {warning}
            </p>
          )}
          <ModelPicker
            {...{ ko, data, choice }}
            busy={false}
            models={eligible}
            choose={setOverride}
          />
          {editing && unavailable && override === undefined && (
            <small>
              {l(
                "Saved model kept until you select a replacement or None.",
                "새 모델 또는 없음을 선택하기 전까지 기존 모델이 유지됩니다.",
              )}
            </small>
          )}
          {value && (
            <input
              type="hidden"
              name="assignment"
              value={JSON.stringify(value)}
            />
          )}
        </>
      )}
    </div>
  );
}

export function ConnectionAlert({
  ko,
  people,
  teamName,
  edit,
  settings,
}: {
  ko: boolean;
  people: import("./Board").Person[];
  teamName: (id: number) => string | undefined;
  edit: (person: import("./Board").Person) => void;
  settings: () => void;
}) {
  const l = (en: string, kr: string) => (ko ? kr : en);
  return (
    <article className="connectionAlert">
      <b>
        <i className="aiOffline" aria-hidden="true" />
        {l("AI not connected", "AI 미연결")}
      </b>
      <p>
        {l(
          "Connect a model before messaging or assigning work.",
          "메시지 전송 및 업무 배정 전에 모델을 연결하세요.",
        )}
      </p>
      <details>
        <summary>
          {l("Affected employees", "미연결 직원")} · {people.length}
        </summary>
        <ul>
          {people.map((p) => (
            <li key={p.id}>
              <span>
                {p.name}
                <small>
                  {teamName(p.team)} · {l("Desk", "좌석")} {p.seat + 1}
                </small>
              </span>
              <button
                type="button"
                aria-label={l("Edit ", "수정 ") + p.name}
                onClick={() => edit(p)}
              >
                {l("Edit", "수정")}
              </button>
            </li>
          ))}
        </ul>
      </details>
      <button type="button" onClick={settings}>
        {l("AI providers", "AI 제공자")}
      </button>
    </article>
  );
}
