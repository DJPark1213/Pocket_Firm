import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { invoke } from "@tauri-apps/api/core";
import { Portrait, type Office } from "./Board";
import { groupsFor, floorsOf } from "./Planner";
import { paintOffice } from "./isometric";
import { drawSky } from "./skyline";
import "./login.css";

export const languages = { en: "English", ko: "한국어" };
type Language = keyof typeof languages;
type Status = {
  registered: boolean;
  unlocked: boolean;
  language: Language;
  username: string | null;
};
type Screen =
  | "loading"
  | "login"
  | "register"
  | "portrait"
  | "reset"
  | "recovery"
  | "language"
  | "name"
  | "layout"
  | "provider"
  | "company"
  | "office";
const available = (username: string) =>
  invoke<boolean>("account", { request: { kind: "available", username } });
const defaultName = "Pocket Firm";
const account = (request: Record<string, unknown>) =>
  invoke<Status>("account", { request });
function code() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (v) =>
    v.toString(16).padStart(2, "0"),
  )
    .join("")
    .toUpperCase();
}

type Company = { id: string; office: Office | null };
const companies = <T,>(request: Record<string, unknown>) =>
  invoke<T>("companies", { request });
function sample(furnished: boolean, look: number): Office {
  const tiles = Array(144).fill(-1);
  tiles[137] = 16;
  tiles[138] = 17;
  for (let y = 9; y < 12; y++)
    for (let x = 7; x < 12; x++) tiles[y * 12 + x] = 14;
  return {
    name: "",
    language: "en",
    teams: furnished
      ? [
          "Engineering",
          "Marketing & Growth",
          "Research",
          "Design",
          "Finance",
        ].map((name, slot) => ({
          id: slot + 1,
          slot,
          name,
          theme: [1, 3, 2, 4, 5][slot],
        }))
      : [],
    people: [],
    notes: [],
    meetings: [],
    former: [],
    revision: 0,
    executives: [
      { role: "ceo", look },
      { role: "assistant", look: 5 },
    ],
    floors: furnished
      ? null
      : [{ name: "1F", tiles, turns: Array(144).fill(0) }],
  };
}
function Preview({ office }: { office: Office }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    paintOffice(
      ref.current!,
      0,
      groupsFor(office, office.teams),
      office.executives,
      floorsOf(office)[0],
      {},
    );
  }, [office]);
  return (
    <canvas
      className="companyMap"
      aria-hidden
      ref={ref}
      width="1000"
      height="590"
    />
  );
}
function Sky() {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => drawSky(ref.current!), []);
  return (
    <canvas className="sky" aria-hidden ref={ref} width="480" height="300" />
  );
}
export function Login({
  children,
}: {
  children: (lock: () => void, providers: boolean) => ReactNode;
}) {
  const [screen, setScreen] = useState<Screen>("loading"),
    [language, setLang] = useState<Language>("en");
  const [resetting, setResetting] = useState(false);
  const [registered, setRegistered] = useState(false),
    [username, setUsername] = useState(""),
    [password, setPassword] = useState(""),
    [repeat, setRepeat] = useState("");
  const [trust, setTrust] = useState(false),
    [visible, setVisible] = useState(false),
    [confirmVisible, setConfirmVisible] = useState(false),
    [look, setLook] = useState<number | null>(null);
  const [previous, setPrevious] = useState(""),
    [recovery, setRecovery] = useState(""),
    [items, setItems] = useState<Company[]>([]);
  const [selected, select] = useState(""),
    [name, setName] = useState(defaultName),
    [furnished, setFurnished] = useState(true),
    [providers, setProviders] = useState(false);
  const office = items.find((item) => item.id === selected)?.office;
  const building =
    screen === "name" || screen === "layout" || screen === "provider";
  async function list() {
    const data = await companies<{ items: Company[]; look: number }>({
      kind: "list",
    });
    setItems(data.items);
    setLook(data.look);
    select(data.items.find((item) => item.office)?.id ?? "");
    go(data.items.length ? "company" : "name");
  }
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const t = (en: string, ko: string) => (language === "ko" ? ko : en);
  const errors: Record<string, string> = {
    missing_company: t(
      "Company file unavailable.",
      "회사 파일을 찾을 수 없습니다.",
    ),
    missing: t(
      "No local owner found. Choose Create account to set up this office.",
      "등록된 로컬 소유자가 없습니다. 계정 만들기를 선택하세요.",
    ),
    denied: t(
      "Incorrect sign-in details or recovery code.",
      "로그인 정보 또는 복구 코드가 일치하지 않습니다.",
    ),
    wait: t(
      "Too many attempts. Wait 30 seconds before trying again.",
      "시도 횟수를 초과했습니다. 30초 후 다시 시도하세요.",
    ),
    invalid: t("Check the account details.", "계정 정보를 확인하세요."),
    vault: t(
      "Windows could not remember this device. Uncheck trust and try again.",
      "기기를 저장할 수 없습니다. 기기 신뢰를 해제하고 다시 시도하세요.",
    ),
    exists: t(
      "This username is taken. Choose a different username or sign in.",
      "이미 사용 중인 이름입니다. 다른 이름을 선택하거나 로그인하세요.",
    ),
    storage: t(
      "Could not open local storage. Please retry.",
      "로컬 저장소를 열 수 없습니다. 다시 시도하세요.",
    ),
  };
  const rules = [
    {
      label: t("At least 9 characters", "9자 이상"),
      ok: Array.from(password).length >= 9,
    },
    {
      label: t("At least one letter", "문자 1자 이상 (한글, 영문 등)"),
      ok: /\p{L}/u.test(password),
    },
    {
      label: t("A digit or special character", "숫자 또는 특수문자 1개 이상"),
      ok: /[\p{Nd}\p{P}\p{S}]/u.test(password),
    },
  ];
  const checking = password.length > 0 || error === "rules";
  const invalidPassword = rules.some((r) => !r.ok);
  const [taken, setTaken] = useState("");
  useEffect(() => {
    if (screen !== "register" || !username.trim()) return;
    let current = true;
    const timer = setTimeout(() => {
      available(username)
        .then((ok) => {
          if (current) setTaken(ok ? "" : username.trim());
        })
        .catch(() => {
          if (current) setError("storage");
        });
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [screen, username]);
  const duplicate =
    screen === "register" &&
    !!username.trim() &&
    (taken === username.trim() || error === "exists");
  function go(next: Screen) {
    setScreen(next);
    setVisible(false);
    setConfirmVisible(false);
    setError("");
  }
  function clear() {
    setPassword("");
    setRepeat("");
    setPrevious("");
    setRecovery("");
    setTrust(false);
    setLook(null);
    setVisible(false);
    setConfirmVisible(false);
  }
  async function refresh(initial = false) {
    const state = await account({ kind: "status" });
    if (initial || state.unlocked)
      setLang(state.language in languages ? state.language : "en");
    setRegistered(state.registered);
    if (!state.unlocked) {
      go("login");
      return;
    }
    setUsername(state.username ?? "");
    await list();
  }
  useEffect(() => {
    refresh(true).catch(() => setError("storage"));
  }, []);
  useEffect(() => {
    if (screen !== "office") document.documentElement.lang = language;
  }, [language, screen]);
  async function lock() {
    setLang(document.documentElement.lang === "ko" ? "ko" : "en");
    setItems([]);
    setUsername("");
    setResetting(false);
    select("");
    setName(defaultName);
    setFurnished(true);
    setProviders(false);
    clear();
    go("loading");
    try {
      await account({ kind: "lock" });
      go("login");
    } catch {
      setError("storage");
    }
  }
  function recoveryStep() {
    setRecovery(code());
    go("recovery");
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError("");
    if (screen === "register" || screen === "reset") {
      if (invalidPassword) return setError("rules");
      if (!username.trim()) return setError("invalid");
      if (password !== repeat) return setError("mismatch");
      if (screen === "register") {
        setBusy(true);
        try {
          if (!(await available(username))) {
            setTaken(username.trim());
            return;
          }
          go("portrait");
        } catch {
          setError("storage");
        } finally {
          setBusy(false);
        }
      } else recoveryStep();
      return;
    }
    if (screen === "portrait") {
      setLook(look ?? 0);
      return recoveryStep();
    }
    setBusy(true);
    try {
      if (screen === "loading") {
        await account({ kind: "lock" });
        await refresh(true);
        return;
      }
      if (screen === "language") {
        go("register");
        return;
      }
      if (screen === "name") {
        if (!name.trim()) return setError("invalid");
        go("layout");
        return;
      }
      if (screen === "layout") {
        go("provider");
        return;
      }
      if (screen === "provider") {
        const id = await companies<string>({
          kind: "create",
          name: name.trim(),
          look,
          furnished,
          language,
        });
        go("loading");
        try {
          await companies({ kind: "open", id });
          setItems([]);
          go("office");
        } catch {
          await list();
          setError("storage");
        }
        return;
      }
      if (screen === "company") {
        if (!office) return setError("missing_company");
        await companies({ kind: "open", id: selected });
        document.documentElement.lang = office.language;
        setItems([]);
        go("office");
        return;
      }
      await account(
        screen === "login"
          ? { kind: "login", username, password, trust }
          : resetting
            ? {
                kind: "reset",
                username,
                code: previous.replace(/[-\s]/g, "").toUpperCase(),
                password,
                recovery,
              }
            : {
                kind: "register",
                username,
                password,
                recovery,
                look,
                language,
              },
      );
      clear();
      go("loading");
      await refresh();
    } catch (err) {
      if (String(err) === "exists") {
        go("register");
        setRecovery("");
      } else if (
        resetting &&
        screen === "recovery" &&
        String(err) === "denied"
      ) {
        go("reset");
        setRecovery("");
      }
      setError(String(err));
      if (screen === "login") setPassword("");
    } finally {
      setBusy(false);
    }
  }
  if (screen === "office") return children(lock, providers);
  const create = !resetting && screen !== "login",
    idCard =
      screen === "language" ||
      screen === "register" ||
      screen === "portrait" ||
      screen === "recovery";
  const title = {
    loading: t("Opening Pocket Firm…", "불러오는 중…"),
    login: registered
      ? t("Welcome back", "다시 오신 것을 환영합니다")
      : t("Welcome to Pocket Firm", "포켓 펌에 오신 것을 환영합니다"),
    register: t("Create your account", "계정 만들기"),
    reset: t("Recover account", "계정 복구"),
    portrait: t("Meet your CEO", "대표 캐릭터 선택"),
    recovery: t("Save your recovery code", "복구 코드 보관"),
    language: t("Choose a language", "언어 선택"),
    name: t("Name your company", "회사 이름 정하기"),
    layout: t("Choose your office", "사무실 선택"),
    provider: t("AI provider setup", "AI 제공업체 설정"),
    company: t("Choose a company", "회사 선택"),
  }[screen];
  const avatar = (i: number) => <Portrait key={i} look={i} />;
  const languagePicker = (
    <select
      aria-label={t("Language", "언어")}
      value={language}
      onChange={(e) => setLang(e.target.value as Language)}
    >
      {Object.entries(languages).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
  const submitLabel =
    screen === "provider"
      ? t("Create company", "회사 만들기")
      : screen === "login"
        ? t("Sign in", "로그인")
        : screen === "recovery"
          ? create
            ? t("Create account", "계정 만들기")
            : t("Reset password", "비밀번호 재설정")
          : screen === "company"
            ? t("Open office", "사무실 열기")
            : screen === "loading"
              ? t("Retry", "다시 시도")
              : t("Continue", "계속");
  return (
    <div
      className={
        "welcome " +
        (idCard
          ? "identity"
          : building || screen === "company"
            ? "selection"
            : "skyline")
      }
    >
      <Sky />
      <div className="loginHead">
        <strong>
          <img
            src={new URL("../src-tauri/icon.svg", import.meta.url).href}
            alt=""
          />
          {idCard || building || office ? "Pocket Firm" : ""}
        </strong>
        <span>● {t("Local device", "로컬 기기")}</span>
        {screen !== "language" && languagePicker}
      </div>
      <div className="entry">
        {idCard ? (
          <div className="badge">
            <small>{t("Owner identification", "소유자 신분증")}</small>
            <div className="photo">{avatar(look ?? 0)}</div>
            <b>{username || t("Owner", "소유자")}</b>
            <span>{t("Owner · CEO", "소유자 · 대표")}</span>
            <div className="barcode" />
          </div>
        ) : building ? (
          <div className="companyArt">
            <small>{t("Layout preview", "배치 미리보기")}</small>
            <h1>{name.trim() || t("Your company", "나의 회사")}</h1>
            <Preview office={sample(furnished, look ?? 0)} />
          </div>
        ) : office ? (
          <div className="companyArt">
            <small>{t("Pocket Firm / Headquarters", "포켓 펌 / 본사")}</small>
            <h1>{office.name}</h1>
            <Preview office={office} />
          </div>
        ) : (
          <div className="wordmark">
            <h1>Pocket Firm</h1>
            <div>{[12, 5, 0, 28, 41].map(avatar)}</div>
          </div>
        )}
        <form onSubmit={submit}>
          <fieldset disabled={busy}>
            {((idCard && create) || building) && (
              <small>
                {t("Setup", "설정")} ·{" "}
                {[
                  "language",
                  "register",
                  "portrait",
                  "recovery",
                  "name",
                  "layout",
                  "provider",
                ].indexOf(screen) + 1}{" "}
                / 7
              </small>
            )}
            <h2>{title}</h2>
            {screen === "language" && languagePicker}
            {screen === "name" && (
              <>
                <p>
                  {t(
                    "This creates a new, independent workspace.",
                    "새로운 독립 작업 공간을 만듭니다.",
                  )}
                </p>
                <label>
                  {t("Company name", "회사 이름")}
                  <input
                    name="company"
                    required
                    maxLength={36}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
              </>
            )}
            {screen === "layout" && (
              <>
                {[true, false].map((value) => (
                  <button
                    className="startOption"
                    key={String(value)}
                    type="button"
                    aria-pressed={value === furnished}
                    onClick={() => setFurnished(value)}
                  >
                    {value
                      ? t("Furnished office", "기본 사무실")
                      : t("Empty floor", "빈 층")}
                    {value === furnished ? " ✓" : ""}
                  </button>
                ))}
                <p>
                  {furnished
                    ? t(
                        "Five departments, a meeting room and a creative room.",
                        "부서 5개, 회의실 및 아이디어룸",
                      )
                    : t(
                        "Only the executive office, Database and Operations remain.",
                        "대표실, 데이터베이스 및 운영만 유지됩니다.",
                      )}
                </p>
              </>
            )}
            {screen === "provider" && (
              <>
                <p>
                  {t(
                    "Optional. Connect a provider in Settings when you open this office, or come back later.",
                    "선택 사항입니다. 입장 시 설정에서 AI 제공업체를 연결하거나 나중에 설정하세요.",
                  )}
                </p>
                <label className="tick">
                  <input
                    type="checkbox"
                    checked={providers}
                    onChange={(e) => setProviders(e.target.checked)}
                  />
                  {t(
                    "Open AI provider settings on entry",
                    "입장 시 AI 제공업체 설정 열기",
                  )}
                </label>
              </>
            )}
            {screen === "register" && (
              <p>
                {t(
                  "Create your local owner profile. You’ll set up your company next.",
                  "로컬 소유자 계정을 만든 후 회사를 설정하세요.",
                )}
              </p>
            )}
            {(screen === "register" ||
              screen === "reset" ||
              screen === "login") && (
              <label>
                {t("Username", "사용자 이름")}
                <input
                  required
                  name="username"
                  aria-invalid={duplicate}
                  aria-describedby={duplicate ? "username-error" : undefined}
                  autoComplete="username"
                  maxLength={36}
                  value={username}
                  onChange={(e) => {
                    setTaken("");
                    setUsername(e.target.value);
                    if (error === "exists") setError("");
                  }}
                />
                {duplicate && (
                  <p id="username-error" role="alert">
                    {errors.exists}
                  </p>
                )}
              </label>
            )}
            {screen === "reset" && (
              <label>
                {t("Recovery code", "복구 코드")}
                <input
                  name="code"
                  required
                  autoComplete="off"
                  value={previous}
                  maxLength={48}
                  onChange={(e) => setPrevious(e.target.value)}
                />
              </label>
            )}
            {(screen === "register" ||
              screen === "reset" ||
              screen === "login") && (
              <>
                <label htmlFor="login-password">
                  {screen === "reset"
                    ? t("New password", "새 비밀번호")
                    : t("Password", "비밀번호")}
                </label>
                <div className="passwordRow">
                  <input
                    required={screen === "login"}
                    aria-invalid={
                      screen !== "login" && checking && invalidPassword
                    }
                    aria-describedby={
                      screen === "login" ? undefined : "password-hint"
                    }
                    id="login-password"
                    name="password"
                    type={visible ? "text" : "password"}
                    autoComplete={
                      screen === "login" ? "current-password" : "new-password"
                    }
                    value={password}
                    maxLength={256}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError("");
                    }}
                  />
                  <button type="button" onClick={() => setVisible(!visible)}>
                    {visible ? t("Hide", "숨기기") : t("Show", "보기")}
                  </button>
                </div>
                {screen === "login" ? (
                  <label className="tick">
                    <input
                      type="checkbox"
                      checked={trust}
                      onChange={(e) => setTrust(e.target.checked)}
                    />
                    {t(
                      "Trust this device and skip sign-in",
                      "기기를 신뢰하고 로그인 건너뛰기",
                    )}
                  </label>
                ) : (
                  <>
                    <ul id="password-hint" aria-live="polite">
                      {rules.map(({ label, ok }) => (
                        <li
                          key={label}
                          className={ok ? "met" : checking ? "unmet" : ""}
                        >
                          <span>{ok ? "✓" : checking ? "×" : "○"}</span>
                          {label}
                        </li>
                      ))}
                    </ul>
                    <label htmlFor="confirm-password">
                      {t("Confirm password", "비밀번호 확인")}
                    </label>
                    <div className="passwordRow">
                      <input
                        id="confirm-password"
                        type={confirmVisible ? "text" : "password"}
                        autoComplete="new-password"
                        name="confirm"
                        aria-describedby="confirm-hint"
                        aria-invalid={
                          (!!repeat || error === "mismatch") &&
                          password !== repeat
                        }
                        value={repeat}
                        maxLength={256}
                        onChange={(e) => {
                          setRepeat(e.target.value);
                          if (error === "mismatch") setError("");
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setConfirmVisible((v) => !v)}
                      >
                        {confirmVisible
                          ? t("Hide", "숨기기")
                          : t("Show", "보기")}
                      </button>
                    </div>
                    <div id="confirm-hint" aria-live="polite">
                      {(repeat || error === "mismatch") && (
                        <span className={password === repeat ? "met" : "unmet"}>
                          {password === repeat
                            ? t("✓ Passwords match", "✓ 비밀번호 일치")
                            : t(
                                "× Passwords do not match",
                                "× 비밀번호 불일치",
                              )}
                        </span>
                      )}
                    </div>
                  </>
                )}
              </>
            )}
            {screen === "portrait" && (
              <>
                <p>
                  {t(
                    "Choose your owner character.",
                    "소유자 캐릭터를 선택하세요.",
                  )}
                </p>
                <div className="picker">
                  <button
                    type="button"
                    aria-label={t("Previous", "이전")}
                    onClick={() => setLook(((look ?? 0) + 59) % 60)}
                  >
                    ❮
                  </button>
                  {avatar(look ?? 0)}
                  <button
                    type="button"
                    aria-label={t("Next", "다음")}
                    onClick={() => setLook(((look ?? 0) + 1) % 60)}
                  >
                    ❯
                  </button>
                </div>
                <div className="caption">{(look ?? 0) + 1} / 60</div>
              </>
            )}
            {screen === "recovery" && (
              <>
                <p>
                  {t(
                    "Store this code somewhere safe outside Pocket Firm. Anyone with it can reset your password. It will only be shown once.",
                    "이 코드를 포켓 펌 외부의 안전한 곳에 보관하세요. 코드로 비밀번호를 재설정할 수 있으며 한 번만 표시됩니다.",
                  )}
                </p>
                <code>{recovery.match(/.{4}/g)?.join("-")}</code>
                <label className="tick">
                  <input type="checkbox" required />
                  {t("I saved this recovery code", "복구 코드를 보관했습니다")}
                </label>
              </>
            )}
            {screen === "company" && (
              <>
                <p>
                  {t("Signed in as ", "로그인 계정 · ")}
                  {username}
                </p>
                {items.map(({ id, office: o }) => (
                  <button
                    key={id}
                    type="button"
                    className="pickCompany"
                    aria-pressed={selected === id}
                    disabled={!o}
                    onClick={() => {
                      select(id);
                      setProviders(false);
                    }}
                  >
                    {o ? (
                      <>
                        {avatar(
                          o.executives.find((e) => e.role === "ceo")?.look ?? 0,
                        )}
                        <div>
                          <strong>{o.name}</strong>
                          <p>
                            {o.teams.length} {t("departments", "부서")} ·{" "}
                            {o.people.length} {t("employees", "직원")}
                          </p>
                        </div>
                        {selected === id ? "✓" : "›"}
                      </>
                    ) : (
                      errors.missing_company
                    )}
                  </button>
                ))}
                <button
                  type="button"
                  className="textLink"
                  onClick={() => {
                    setName(defaultName);
                    setFurnished(true);
                    setProviders(false);
                    go("name");
                  }}
                >
                  {t("+ Create another company", "+ 회사 추가")}
                </button>
              </>
            )}
            {error &&
              error !== "exists" &&
              error !== "rules" &&
              error !== "mismatch" && (
                <p role="alert">{errors[error] ?? errors.storage}</p>
              )}
            {(screen !== "loading" || error) && (
              <button className="enter" type="submit">
                {busy
                  ? t("Please wait…", "잠시만 기다려주세요…")
                  : submitLabel + " →"}
              </button>
            )}
            {screen === "login" && (
              <button
                type="button"
                className="createOwner"
                onClick={() => {
                  clear();
                  setUsername("");
                  setResetting(false);
                  go("language");
                }}
              >
                {t("Create account", "계정 만들기")}
              </button>
            )}
            {screen === "login" && registered && (
              <button
                className="textLink"
                type="button"
                onClick={() => {
                  clear();
                  setResetting(true);
                  go("reset");
                }}
              >
                {t("Forgot password?", "비밀번호 찾기")}
              </button>
            )}
            {idCard || screen === "reset" ? (
              <button
                className="textLink"
                type="button"
                onClick={() => {
                  if (screen === "register") go("language");
                  else if (screen === "recovery")
                    go(resetting ? "reset" : "portrait");
                  else if (screen === "portrait") go("register");
                  else {
                    clear();
                    go("login");
                  }
                }}
              >
                ← {t("Back", "뒤로")}
              </button>
            ) : building && (screen !== "name" || items.length > 0) ? (
              <button
                className="textLink"
                type="button"
                onClick={() => {
                  if (screen === "name") setProviders(false);
                  go(
                    screen === "provider"
                      ? "layout"
                      : screen === "layout"
                        ? "name"
                        : "company",
                  );
                }}
              >
                {t("← Back", "← 뒤로")}
              </button>
            ) : registered && (screen === "company" || screen === "name") ? (
              <button
                className="textLink"
                type="button"
                data-tip={t("Sign out", "로그아웃")}
                onClick={lock}
              >
                {t("Sign out", "로그아웃")}
              </button>
            ) : null}
          </fieldset>
        </form>
      </div>
    </div>
  );
}
