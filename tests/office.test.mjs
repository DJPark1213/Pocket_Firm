import { execFileSync } from "node:child_process";
import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile, readFile, readdir } from "node:fs/promises";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { once } from "node:events";
import { createServer } from "node:net";

const viewport = { width: 1440, height: 900 };
const output = resolve("test-results");
await mkdir(output, { recursive: true });
const tmp = await mkdtemp(join(output, "company-"));
const logs = [];
async function start(
  run,
  root = tmp,
  audio = false,
  trace = true,
  empty = true,
  loginTest = false,
) {
  // An isolated WebView2 profile and SQLite location keep automation away from the real company.
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  server.close();
  const child = spawn(resolve("src-tauri/target/debug/pocket-firm.exe"), [], {
    windowsHide: true,
    env: {
      ...process.env,

      POCKET_FIRM_TEST_DIR: root,
      WEBVIEW2_USER_DATA_FOLDER: join(root, "profile-" + port),
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
        "--remote-debugging-port=" +
        port +
        " --remote-debugging-address=127.0.0.1 --disable-background-networking" +
        (audio
          ? " --use-fake-device-for-media-stream --use-fake-ui-for-media-stream"
          : ""),
    },
  });
  child.stderr.on("data", (buf) => console.error(buf.toString().slice(-500)));
  let conn;
  try {
    const url = "http://127.0.0.1:" + port;
    for (let i = 0; i < 120; i++) {
      if (child.exitCode !== null) throw Error("App exited: " + child.exitCode);
      try {
        if (
          (await fetch(url + "/json/list").then((r) => r.json())).some((x) =>
            x.url.includes("tauri.localhost"),
          )
        )
          break;
      } catch {}
      await wait(150);
    }
    conn = await chromium.connectOverCDP(url, { timeout: 5000 });
    let page;
    for (let i = 0; i < 50 && !page; i++) {
      page = conn
        .contexts()
        .flatMap((ctx) => ctx.pages())
        .find((p) => p.url().includes("tauri.localhost"));
      if (!page) await wait(100);
    }
    assert.ok(page, "Expected the embedded Pocket Firm webview");
    page.setDefaultTimeout(5000);
    const errors = [],
      external = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.context().route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (
        ["http:", "https:", "ws:", "wss:"].includes(url.protocol) &&
        !["tauri.localhost", "ipc.localhost"].includes(url.hostname)
      ) {
        external.push(url.hostname);
        return route.abort();
      }
      return route.continue();
    });
    await page.reload();
    page.on("console", (msg) => {
      if (msg.type() === "error") console.error(msg.text());
    });
    await page.setViewportSize(viewport);
    if (!loginTest) {
      await page.locator(".welcome .enter").waitFor();
      await page.evaluate(async (empty) => {
        const invoke = window.__TAURI_INTERNALS__.invoke;
        const account = (request) => invoke("account", { request });
        const status = await account({ kind: "status" });
        const owner = {
          username: "fixture",
          password: "temporary test owner only!",
        };
        if (!status.unlocked)
          await account(
            status.registered
              ? { kind: "login", ...owner, trust: false }
              : {
                  kind: "register",
                  ...owner,
                  look: null,
                  recovery: crypto.randomUUID().replaceAll("-", ""),
                  language: status.language,
                },
          );
        const firms = await invoke("companies", { request: { kind: "list" } });
        if (!firms.items.length)
          await invoke("companies", {
            request: {
              kind: "create",
              name: "Test workspace",
              language: status.language,
              furnished: !empty,
            },
          });
      }, empty);
      await page.reload();
      await page.locator(".selection .enter").click();
    }
    if (trace)
      await page
        .context()
        .tracing.start({ screenshots: true, snapshots: true });
    try {
      if (!loginTest) await page.locator(".board").waitFor();
      await run(page, child.pid);
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
    } catch (e) {
      if (loginTest) throw e;
      console.log(await page.locator("body").innerText());
      await page.screenshot({ path: join(output, "failure.png") });
      throw e;
    } finally {
      if (modelFixtures.has(page)) {
        await page.evaluate(() => window.__TAURI_INTERNALS__.invoke("providers", {
          request:{kind:"disconnect",provider:"openai"},
        }));
      }
      if (trace)
        await page
          .context()
          .tracing.stop({ path: join(output, "trace-" + Date.now() + ".zip") });
    }
  } finally {
    await conn?.close();
    if (child.exitCode === null) {
      const exited = once(child, "exit");
      child.kill();
      await exited;
    }
  }
}
const shot = (p, id) =>
  p.screenshot({ path: join(output, id + ".png"), animations: "allow" });
const close = (p) => p.locator("aside .line button").click();
// Only seed a fresh, isolated test workspace. Never contact a real provider.
const modelFixtures = new WeakSet();
async function seedTestModel(p, root) {
  const { DatabaseSync } = await import("node:sqlite");
  const dir = join(root, "companies");
  assert.equal(resolve(root, ".."), output);
  const files = (await readdir(dir)).filter(f => /^[a-f0-9]{32}\.db$/.test(f));
  assert.equal(files.length, 1);
  const db = new DatabaseSync(join(dir, files[0]));
  try {
    assert.equal(db.prepare("SELECT count(*) AS n FROM provider_connections WHERE vault_ref IS NOT NULL").get().n, 0);
    await p.evaluate(() => window.__TAURI_INTERNALS__.invoke("providers", {
      request: {kind:"save", provider:"openai",key:"synthetic-desktop-fixture"},
    }));
    modelFixtures.add(p);
    assert.equal(db.prepare("UPDATE provider_connections SET enabled=1,health='verified',catalog=? WHERE provider='openai'").run(JSON.stringify([{id:"fixture",maxOutput:65536}])).changes, 1);
    await p.evaluate(() => window.__TAURI_INTERNALS__.invoke("providers", {
      request:{kind:"defaultModel",provider:"openai",model:"fixture"},
    }));
  } finally {
    db.close();
  }
}
const add = async (p, name, role, look) => {
  if ((await p.locator(".teamToggle").getAttribute("aria-expanded")) !== "true")
    await p
      .locator(".toolbar")
      .getByRole("button", { name: /^(Team|직원 목록)$/ })
      .click();
  await p.locator("aside .primary").click();
  await p.locator("[name=name]").fill(name);
  await p.locator("[name=role]").selectOption("__custom__");
  await p.locator("[name=customRole]").fill(role);
  await p.locator("fieldset button").nth(look).click();
  await p.locator(".personForm .modelPicker").waitFor();
  await p.locator("form button[type=submit]").click();
  await p.getByRole("heading", { name, exact: true }).waitFor();
};
const dept = async (p, name, i) => {
  await p.locator(".stats").click();
  await p.locator("aside .primary").click();
  await p.locator("[name=name]").fill(name);
  await p.locator("[name=theme]").selectOption(String(i));
  await p.locator("form button").click();
  await p.locator(".room").waitFor();
};
async function snapshot(p) {
  return p.evaluate(() =>
    window.__TAURI_INTERNALS__.invoke("office", { action: { kind: "load" } }),
  );
}
test("offline Windows office and restart", { timeout: 150000 }, async () => {
  let before;
  await start(async (p) => {
    assert.equal((await snapshot(p)).teams.length, 0);
    await shot(p, "empty");
    assert.equal(await p.locator(".sprite").count(), 2);
    await p.getByLabel("CEO", { exact: true }).click();
    await p.getByText("At desk · Set away").click();
    await p.getByLabel("Style 20", { exact: true }).click();
    await p
      .locator('.looks [aria-pressed=true][aria-label="Style 20"]')
      .waitFor();
    await shot(p, "styles");
    const styles = p.locator(".looks button");
    assert.equal(await styles.count(), 20);
    await p.getByLabel("Next styles").click();
    await shot(p, "styles2");
    await p.getByLabel("Next styles").click();
    await p.getByLabel("Style 60", { exact: true }).click();
    await p
      .locator('.looks [aria-pressed=true][aria-label="Style 60"]')
      .waitFor();
    await shot(p, "styles3");
    await p.getByLabel("Previous styles").click();
    await p.getByLabel("Style 21", { exact: true }).waitFor();
    await close(p);
    await p.getByText("CEO · Away").waitFor();
    await p.getByLabel("Personal assistant", { exact: true }).click();
    await p.getByText("No assistant connected.").waitFor();
    await close(p);
    const departments = [
      "Product",
      "Engineering",
      "Research",
      "Marketing & Growth",
      "Design",
      "Finance",
      "Legal & Ethics",
      "Strategy & Planning",
    ];
    const names = [
      "Mia",
      "Jules",
      "Theo",
      "Leo",
      "Ava",
      "Kai",
      "Sam",
      "Max",
      "Nora",
      "Ben",
      "Ivy",
      "Ray",
      "Zoe",
      "Ash",
      "Liv",
      "Eli",
    ];
    const roles = [
      "Product Lead",
      "Strategist",
      "CTO",
      "Developer",
      "Researcher",
      "Analyst",
      "Marketer",
      "Growth Lead",
      "Designer",
      "UX Lead",
      "CFO",
      "Finance Lead",
      "Counsel",
      "Ethics Lead",
      "Strategy Lead",
      "Planner",
    ];
    for (const [i, d] of departments.entries()) {
      await dept(p, d, i);
      for (let k = 0; k < 2; k++)
        await add(p, names[2 * i + k], roles[2 * i + k], (2 * i + k) % 16);
      if (i === 0) {
        await add(p, "Finn", "PM", 0);
        await add(p, "Luna", "Analyst", 1);
      }
      if (i === 1) await add(p, "Owen", "QA Lead", 2);
      await p.locator(".toolbar button").first().click();
    }
    await p.getByLabel("Previous").click();
    await shot(p, "lobby");
    for (const [width, height] of [
      [900, 640],
      [1440, 900],
    ]) {
      await p.setViewportSize({ width, height });
      assert.ok(
        await p.evaluate(
          () =>
            document.querySelector("header").getBoundingClientRect().bottom <=
            document.querySelector(".toolbar").getBoundingClientRect().top,
        ),
      );
    }
    await p.locator(".sign").filter({ hasText: "Product" }).click();
    await shot(p, "floor");
    await add(p, "민지", "개발자", 5);
    await p.locator(".toolbar button").first().click();
    await p.getByLabel("Product · 5").waitFor();
    for (const name of ["Mia", "Jules", "Finn", "Luna"])
      await p
        .locator(".sprite")
        .and(p.getByLabel(name, { exact: true }))
        .waitFor();
    assert.equal(await p.locator('.sprite[aria-label="민지"]').count(), 0);
    const mia = p.getByLabel("Mia", { exact: true });
    const position = (el) =>
      el.evaluate((node) => node.style.left + "," + node.style.top);
    const ceo = p.getByLabel("CEO", { exact: true }),
      desk = await position(ceo);
    await p.mouse.move(1, 1);
    const moved = async (el) => {
      const from = await position(el);
      for (let i = 0; i < 30; i++) {
        await wait(70);
        if ((await position(el)) !== from) return;
      }
      assert.fail("Expected movement from " + from);
    };
    await moved(mia);
    await mia.click();
    await p.mouse.move(1, 1);
    const stopped = await position(mia);
    await wait(400);
    assert.equal(await position(mia), stopped);
    await shot(p, "walking");
    assert.equal(await position(ceo), desk);
    await p.getByRole("heading", { name: "Mia" }).waitFor();
    await close(p);
    await p.mouse.move(1, 1);
    await moved(mia);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await wait(100);
    const reduced = await position(mia);
    await wait(300);
    assert.equal(await position(mia), reduced);
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.getByLabel("Product · 5").click();
    await close(p);
    await p.mouse.move(1, 1);
    await moved(mia);
    await mia.click();
    await p.getByRole("heading", { name: "Mia" }).waitFor();
    await p.mouse.move(1, 1);
    const frozen = await position(mia);
    await wait(350);
    assert.equal(await position(mia), frozen);
    await shot(p, "selected");
    await close(p);
    await p.mouse.move(1, 1);
    await moved(mia);
    await p.locator("header select").selectOption("ko");
    await p.locator("html[lang=ko]").waitFor({ state: "attached" });
    await p.locator("header button").last().click();
    await p.locator("[name=name]").fill("스튜디오");
    await p.locator("form button").click();
    await p.locator("aside").waitFor({ state: "hidden" });
    before = await snapshot(p);
    assert.equal(before.people.length, 20);
    assert.equal(before.executives.find((e) => e.role === "ceo").look, 59);
    assert.ok(before.people.some((e) => e.look === 15));
    assert.equal(before.name, "스튜디오");
    await writeFile(join(tmp, "before.json"), JSON.stringify(before));
    logs.push(
      "8 departments, 20 local profiles; executive pair; pause and resume passed",
    );
  });
  await start(async (p) => {
    const after = await snapshot(p);
    await writeFile(join(tmp, "after.json"), JSON.stringify(after));
    assert.deepEqual(after, before);
    await p.locator(".sign").filter({ hasText: "제품" }).click();
    await p.locator("aside .row").last().click();
    await p.getByRole("heading", { name: "민지" }).waitFor();
    await shot(p, "korean");
    await close(p);
    for (const n of ["A", "B", "C", "D"]) await add(p, n, "QA", 2);
    await p.locator("aside .row").waitFor();
    assert.equal(await p.locator(".room .sprite").count(), 9);
    await p.locator(".toolbar button").first().click();
    await p.locator(".stats").click();
    await p.locator("aside .primary").click();
    await p.locator("[name=name]").fill("product");
    await p.locator("form button").click();
    await p.locator("[role=alert]").waitFor();
    await p.locator("[name=name]").fill("추가 부서");
    await p.locator("form button").click();
    await p.locator(".room").waitFor();
    await p.locator(".toolbar button").first().click();
    await p.getByLabel("추가 부서 · 0").waitFor();
    logs.push("Room and floor overflow, duplicate name recovery passed");
    logs.push(
      "Database identical after process restart; Korean selection passed",
    );
  });
  if (process.env.FIRM_REFERENCE) {
    const source = resolve(process.env.FIRM_REFERENCE);
    assert.equal(
      createHash("sha256")
        .update(await readFile(source))
        .digest("hex"),
      "4929307f74e5b00a2fa7916da39dd05b420f1eb6a22016f402453a9ad0908a4c",
    );
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ viewport, offline: true });
      await page.goto(pathToFileURL(source).href);
      await page.locator("#labels button").first().waitFor();
      await shot(page, "approved");
      await page
        .locator("#labels button")
        .filter({ hasText: "Engineering" })
        .first()
        .click();
      await page.locator("#roomBar").waitFor();
      await shot(page, "approved-team");
      await writeFile(
        join(output, "overview-review.html"),
        "<!doctype html><meta charset=utf-8><title>Pocket Firm · Overview</title><style>body{background:#20192d;color:#fff1ce;font:16px system-ui;margin:2%}main{display:flex;gap:1%}section{width:49%}img{width:100%}</style><h2>Company overview · 1440 × 900</h2><p>Click either image for full size. The native build uses a separate test company.</p><main><section>Approved HTML<a href=approved.png><img src=approved.png></a></section><section>Native Windows build<a href=lobby.png><img src=lobby.png></a></section></main>",
      );
    } finally {
      await browser.close();
    }
  }
  if (process.env.OFFICE_REFERENCE) {
    const source = resolve(process.env.OFFICE_REFERENCE);
    const hash = createHash("sha256")
      .update(await readFile(source))
      .digest("hex");
    assert.equal(
      hash,
      "9b47b8269a2d5426c7f2e8ae17a32e9eae2edc77b345893116df5a4b28026712",
    );
    const browser = await chromium.launch();
    try {
      const p = await browser.newPage({ viewport, offline: true });
      await p.goto(pathToFileURL(source).href);
      await p.locator("#board .plate").first().waitFor();
      await shot(p, "reference-lobby");
      await p.locator("#board .plate").first().click();
      await shot(p, "reference-floor");
      const tiles = await Promise.all(
        [
          "reference-lobby",
          "lobby",
          "reference-floor",
          "floor",
          "empty",
          "korean",
        ].map(async (id, i) => {
          const png = await readFile(join(output, id + ".png"));
          return (
            "<article><h2>" +
            [
              "Reference · Lobby",
              "Pocket Firm · Lobby",
              "Reference · Department",
              "Pocket Firm · Department",
              "New local company",
              "Korean · After restart",
            ][i] +
            '</h2><img alt="' +
            id +
            '" src="data:image/png;base64,' +
            png.toString("base64") +
            '"></article>'
          );
        }),
      );
      await writeFile(
        join(output, "review.html"),
        '<!doctype html><meta charset="UTF-8"><title>Office review</title><style>body{background:#20192d;color:#ffedc9;font:16px system-ui;margin:2%}main{display:grid;grid-template-columns:1fr 1fr;gap:1em}img{width:100%}h2{font-size:16px}button{padding:.6em}body.large main{display:block}</style><h1>Pocket Firm · milestone1</h1><p>1440 × 900 · Populated views use an isolated test company. New companies start with five departments.</p><button onclick="document.body.classList.toggle(\'large\')">Toggle side-by-side / full width</button><main>' +
          tiles.join("") +
          "</main>",
      );
      logs.push(hash);
    } finally {
      await browser.close();
    }
  }
  console.log({ viewport, tmp, logs });
});
test(
  "planner transactions, floor changes and restart",
  { timeout: 90000 },
  async () => {
    let saved;
    await start(async (p) => {
      const click = (name) =>
        p.getByRole("button", { name, exact: true }).click();
      const tile = async (j, button = "left") => {
        const b = await p.locator(".planMap canvas").boundingBox();
        const x = j % 12,
          y = Math.floor(j / 12);
        await p.mouse.click(
          b.x + ((500 + 40 * (x - y)) * b.width) / 1000,
          b.y + ((85 + 20 * (x + y)) * b.height) / 590,
          { button },
        );
      };
      if ((await snapshot(p)).language === "ko")
        await p.locator("header select").selectOption("en");
      await click("Plan office");
      const original = await snapshot(p);
      await shot(p, "planner");
      await click("Zoom in");
      await tile(52);
      await tile(55);
      await click("Reset view");
      await p
        .locator(".planBody strong")
        .filter({ hasText: "Creative room" })
        .waitFor();
      await tile(56, "right");
      await tile(56, "right");
      await click("Floor lamp");
      await tile(40);
      await click("Confirm placement");
      await tile(52, "right");
      await tile(52, "right");
      await p
        .getByRole("button", { name: "＋ New department", exact: true })
        .waitFor();
      await tile(52);
      await tile(52);
      await p
        .getByRole("button", { name: "＋ New department", exact: true })
        .waitFor();
      await tile(52);
      await tile(95);
      await click("Confirm placement");
      await click("Reset");
      assert.deepEqual(await snapshot(p), original);
      await p
        .locator(".planBody button")
        .filter({ hasText: "Meeting room" })
        .click();
      await tile(51, "right");
      await p.locator(".planBody strong").filter({ hasText: "11 ◇" }).waitFor();
      await click("Reset");
      await p
        .locator(".planBody button")
        .filter({ hasText: "Meeting room 12" })
        .waitFor();
      await click("Floors");
      await click("＋ Add floor");
      await click("Cancel");
      assert.deepEqual(await snapshot(p), original);
      await click("Plan office");
      await click("Floors");
      await click("＋ Add floor");
      await p.locator(".planBody input").first().fill("Studio");
      await click("Rooms");
      await click("＋ New department");
      await p.getByLabel("Department preset").selectOption("11");
      await tile(0);
      await tile(0, "right");
      await p.locator(".planBody strong").filter({ hasText: "0 ◇" }).waitFor();
      await click("Reset");
      await click("＋ New department");
      await p.getByLabel("Department preset").selectOption("11");
      assert.equal(await p.getByLabel("Korean name").count(), 0);
      await p.getByPlaceholder("Department name").fill("Studio Labs");
      const b = await p.locator(".planMap canvas").boundingBox();
      const point = (x, y) => [
        b.x + ((500 + 40 * (x - y)) * b.width) / 1000,
        b.y + ((85 + 20 * (x + y)) * b.height) / 590,
      ];
      await p.mouse.move(...point(0, 0));
      await p.mouse.down();
      await p.mouse.move(...point(2, 0), { steps: 8 });
      await p.mouse.up();
      await p.locator(".planBody strong").filter({ hasText: "3 ◇" }).waitFor();
      await click("Apply");
      await p.getByRole("status").waitFor();
      for (const j of [12, 13, 24]) await tile(j);
      await click("Done");
      await click("↶ Undo");
      assert.equal(
        await p.getByPlaceholder("Department name").inputValue(),
        "Studio Labs",
      );
      await click("Done");
      await click("Database");
      await tile(100);
      await click("Confirm placement");
      await tile(100);
      await click("Rotate");
      await tile(99);
      await click("Confirm placement");
      await p.mouse.click(
        point(6, 11)[0],
        point(6, 11)[1] - (30 * b.height) / 590,
      );
      await click("Rotate");
      await tile(101);
      await click("Confirm placement");
      await click("Reading bench");
      await tile(89);
      await p.mouse.move(...point(5, 7));
      await p.mouse.down();
      await p.mouse.move(...point(6, 7), { steps: 5 });
      await p.mouse.up();
      await p.locator(".pickMenu button").first().click();
      await shot(p, "placement");
      await click("Confirm placement");
      assert.equal(await p.locator(".pickMenu").count(), 0);
      await tile(90);
      await tile(91);
      await click("Confirm placement");
      await tile(91);
      await tile(90);
      await click("Remove");
      await click("↶ Undo");
      await click("Apply");
      await p.locator(".board").waitFor();
      saved = await snapshot(p);
      const last = saved.floors.at(-1);
      assert.equal(last.name, "Studio");
      assert.equal(last.tiles[99], 16);
      assert.equal(last.tiles[100], -1);
      assert.equal(last.turns[99], 1);
      assert.equal(last.turns[101], 1);
      assert.equal(last.tiles[101], 17);
      assert.equal(last.tiles[89], -1);
      assert.equal(last.tiles[90], -3);
      assert.equal(last.turns[90], 1);
      assert.equal(saved.teams.at(-1).name, "Studio Labs");
      assert.equal(saved.teams.at(-1).theme, 11);
      await p.locator("header select").selectOption("ko");
      await p
        .getByText(/정보 보안/)
        .first()
        .waitFor();
      await p.locator("header select").selectOption("en");
      await click("Plan office");
      await p
        .locator(".planBody button")
        .filter({ hasText: "Studio Labs" })
        .click();
      await p.getByPlaceholder("Department name").fill("Security Lab");

      await click("Done");
      await click("＋ New department");
      await p.getByPlaceholder("Department name").fill("Sibling");
      for (const j of [24, 2, 13]) await tile(j, "right");
      await p.getByRole("status").waitFor();
      for (const j of [24, 25, 36, 37]) await tile(j);
      await click("Apply");
      await p
        .getByRole("status")
        .filter({ hasText: "two different sides" })
        .waitFor();
      for (const j of [24, 25]) await tile(j, "right");
      for (const j of [48, 49]) await tile(j);
      await click("Apply");
      await p.locator(".board").waitFor();
      saved = await snapshot(p);
      assert.equal(saved.teams.at(-2).korean, "정보 보안");
      assert.equal(saved.teams.at(-2).name, "Security Lab");
      assert.equal(
        saved.floors
          .at(-1)
          .tiles.filter((v) => v === 20 + saved.teams.at(-2).slot).length,
        4,
      );
    });
    await start(async (p) => {
      assert.deepEqual(await snapshot(p), saved);
      const click = (name) =>
        p.getByRole("button", { name, exact: true }).click();
      await click("Plan office");
      await click("Floors");
      await p.locator(".planBody button").filter({ hasText: "Studio" }).click();
      await click("Delete floor");
      await click("Confirm removal · Keep teams");
      await click("Apply");
      await p.locator(".board").waitFor();
      const now = await snapshot(p);
      assert.deepEqual(now.people, saved.people);
      assert.deepEqual(now.teams, saved.teams);
      assert.equal(now.floors.length, saved.floors.length - 1);
    });
  },
);
test(
  "16 departments and 55 employees across four floors",
  { timeout: 60000 },
  async () => {
    await start(
      async (p) => {
        const base = await snapshot(p);
        const action = (action) =>
          p.evaluate(
            (action) => window.__TAURI_INTERNALS__.invoke("office", { action }),
            action,
          );
        // This test can also run separately, using the empty isolated database.
        const floors = Array.from({ length: 4 }, (_, i) => ({
          name: "Wing " + (i + 1),
          tiles: Array(144).fill(-1),
          turns: Array(144).fill(0),
        }));
        const additions = [];
        const offset = base.teams.length
          ? Math.max(...base.teams.map((t) => t.slot)) + 1
          : 0;
        for (const [index, f] of floors.entries()) {
          f.tiles[112] = 16;
          f.tiles[113] = 17;
          if (index === 0)
            for (let y = 9; y < 12; y++)
              for (let x = 9; x < 12; x++) f.tiles[y * 12 + x] = 14;
          for (let i = 0; i < 4; i++) {
            const slot = offset + index * 4 + i;
            additions.push({ slot, name: "Wing team " + slot, theme: i });
            for (let y = 0; y < 3; y++)
              for (let x = 0; x < 4; x++)
                f.tiles[(y + (i >= 2 ? 5 : 0)) * 12 + x + (i % 2 ? 8 : 0)] =
                  slot + 20;
          }
        }
        const result = await action({
          kind: "plan",
          floors,
          additions,
          revision: base.revision,
        });
        for (let j = 0; j < 55; j++)
          await action({
            kind: "employee",
            team: result.teams.at(-16 + (j % 16)).id,
            role: "Designer",
            name: "Walker " + j,
            look: j % 8,
          });
        await p.reload();
        for (let i = 0; i < 4; i++) {
          await p.getByText("Wing " + (i + 1), { exact: true }).waitFor();
          const sprites = p.locator(".sprite");
          await sprites.first().waitFor();
          const coords = () =>
            sprites.evaluateAll((nodes) =>
              nodes.map((n) => n.style.left + "/" + n.style.top),
            );
          const before = await coords();
          assert.equal(before.length, [18, 15, 12, 12][i]);
          await wait(1150);
          const after = await coords();
          assert.notDeepEqual(after, before);
          assert.equal(new Set(after).size, before.length);
          if (i === 0) await shot(p, "motion-scale");
          if (i < 3) await p.getByLabel("Next", { exact: true }).click();
        }
      },
      await mkdtemp(join(output, "scale-")),
    );
  },
);
test(
  "department interiors, meetings and informal notes",
  { timeout: 90000 },
  async () => {
    const root = await mkdtemp(join(output, "department-"));
    const click = (p, name) =>
      p.getByRole("button", { name, exact: true }).click();
    await start(async (p) => {
      const invoke = (action) =>
        p.evaluate(
          (action) => window.__TAURI_INTERNALS__.invoke("office", { action }),
          action,
        );
      for (const [slot, name] of [
        "Engineering",
        "Research",
        "Design",
        "Marketing",
      ].entries()) {
        const o = await invoke({
          kind: "department",
          slot,
          name,
          theme: [1, 2, 4, 3][slot],
        });
        for (let i = 0; i < [32, 16, 8, 1][slot]; i++)
          await invoke({
            kind: "employee",
            team: o.teams[slot].id,
            name: "Person " + (i + 1),
            role: "Specialist",
            look: i % 8,
          });
      }
      await p.reload();
      for (const [name, n] of [
        ["Marketing", 1],
        ["Design", 8],
        ["Research", 16],
        ["Engineering", 32],
      ]) {
        await click(p, name + " · " + n);
        await p.locator(".room .sprite").first().waitFor();
        assert.equal(await p.locator(".room .sprite").count(), n);
        assert.equal(await p.locator("aside .row").count(), n);
        assert.equal(await p.locator(".toolbar [aria-label=Next]").count(), 0);
        await shot(p, "team-" + n);
        if (n !== 32) await p.locator(".toolbar button").first().click();
      }
      assert.ok(await p.locator("aside .primary").isDisabled());
      await click(p, "Bulletin board");
      await p.locator("aside select").selectOption({ index: 2 });
      await p
        .locator("aside textarea")
        .fill("Ideas for Friday\n금요일 아이디어");
      await click(p, "Post note");
      await p.locator(".memo").waitFor();
      await shot(p, "team-board");
      await click(p, "Meeting room");
      await p.getByPlaceholder("Meeting topic").fill("Weekly design review");
      for (let i = 0; i < 8; i++) await p.getByRole("checkbox").nth(i).check();
      assert.ok(await p.getByRole("checkbox").nth(8).isDisabled());
      await click(p, "Start meeting");
      await p.getByText("Weekly design review").waitFor();
      await shot(p, "team-meeting");
      await click(p, "Person 1");
      await p.getByText("In meeting", { exact: true }).waitFor();
      await p.getByText("Weekly design review").waitFor();
      assert.equal(await p.locator(".room .sprite").count(), 32);
      const state = await snapshot(p);
      assert.equal(state.meetings[0].attendees.length, 8);
      assert.equal(state.notes[0].author, state.people[1].id);
    }, root);
    await start(async (p) => {
      await click(p, "Engineering · 32");
      await click(p, "Meetings");
      await p.getByText("Weekly design review").waitFor();
      await click(p, "End meeting");
      await p.getByPlaceholder("Meeting topic").waitFor();
      await click(p, "Board");
      await p.getByText(/금요일 아이디어/).waitFor();
      await click(p, "Remove");
      await p.locator(".memo").waitFor({ state: "detached" });
      const state = await snapshot(p);
      assert.deepEqual(state.meetings, []);
      assert.deepEqual(state.notes, []);
    }, root);
  },
);
test(
  "owner desk, thread isolation, voice and local files",
  { timeout: 60000 },
  async () => {
    const root = await mkdtemp(join(output, "chats-"));
    const click = (p, name) =>
      p.getByRole("button", { name, exact: true }).click();
    await start(
      async (p) => {
        await click(p, "Security");
        await click(p, "Rulebook");
        await click(p, "Now");
        await dept(p, "Engineering", 1);
        await p.locator("aside .line button").first().click();
        await p.locator(".teamToggle").click();
        await p.locator("aside .primary").waitFor();
        await seedTestModel(p, root);
        await add(p, "Minji", "Engineer", 2);
        await click(p, "Profile");
        await click(p, "Chat");
        await p.getByRole("log").waitFor();
        await p.getByRole("button", { name: "Work", exact: true }).waitFor();
        const editor = p.locator(".employeeComposer textarea"),
          shared = p.locator("section .composer textarea");
        await shared.waitFor();
        await editor.fill("Keep my draft");
        await p.getByLabel("Recipient").selectOption("team:1");
        assert.equal(await shared.inputValue(), "");
        await shared.fill("Group only");
        await shared.press("Enter");
        await p
          .getByRole("log")
          .getByText("Group only", { exact: true })
          .waitFor();
        await p.getByLabel("Recipient").selectOption("person:1");
        assert.equal(await editor.inputValue(), "Keep my draft");
        await shared.fill("Separate draft");
        await p.locator(".employeeComposer").getByText("＋ Material").click();
        const dialog = p.getByRole("dialog");
        await dialog.locator("[type=file]").setInputFiles({
          name: "notes.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("material text"),
        });
        await dialog.getByText("notes.txt").waitFor();
        await dialog
          .getByRole("button", { name: "Attach", exact: true })
          .click();
        await editor.press("Enter");
        await p
          .getByRole("log")
          .getByText("Keep my draft", { exact: true })
          .waitFor();
        await editor.fill("후속 메시지");
        await click(p, "Send");
        await p
          .getByRole("log")
          .getByText("후속 메시지", { exact: true })
          .waitFor();
        assert.equal(await p.locator(".bubble").count(), 2);
        await shot(p, "conversation");
        assert.ok(
          await p.locator(".employeeComposer input[type=file]").isHidden(),
        );
        assert.ok(
          await p
            .locator(".employeeComposer .composeRow")
            .evaluate(
              (row) =>
                row.scrollWidth <= row.clientWidth + 1 &&
                new Set(
                  [...row.querySelectorAll("button")].map(
                    (btn) => btn.offsetTop,
                  ),
                ).size === 1,
            ),
        );
        assert.equal(await shared.inputValue(), "Separate draft");
        await p
          .locator(".employeeComposer")
          .getByRole("button", { name: "Voice" })
          .click();
        await wait(750);
        await click(p, "Stop").catch(async () => {
          throw new Error(await p.locator(".employeeComposer").innerText());
        });
        await p.locator(".chips button").waitFor();
        await click(p, "Send");
        await p.locator(".bubble").nth(2).waitFor();
        await click(p, "Owner desk");
        await shot(p, "owner");
        await p.setViewportSize({ width: 900, height: 640 });
        assert.ok(
          await p.evaluate(() =>
            [
              document.body,
              document.querySelector("header"),
              document.querySelector(".composeRow"),
            ].every((el) => el.scrollWidth <= el.clientWidth + 1),
          ),
        );
        await p.setViewportSize(viewport);
        await click(p, "Menu");
        await click(p, "Database");
        await click(p, "Conversations");
        await p.locator("aside .row").first().click();
        await p.locator(".bubble").nth(2).waitFor();
        assert.equal(await p.locator(".bubble").count(), 3);
      },
      root,
      true,
    );
    await start(async (p) => {
      await p.getByLabel("Recipient").selectOption("person:1");
      await p.locator(".bubble").nth(2).waitFor();
      assert.equal(await p.locator(".bubble").count(), 3);
      await p.locator(".fileLink").first().click();
      await p.locator(".bubble a[download='notes.txt']").waitFor();
      const text = await p.evaluate(async () =>
        new TextDecoder().decode(
          await window.__TAURI_INTERNALS__.invoke("material", { id: 1 }),
        ),
      );
      assert.equal(text, "material text");
      await p.locator(".fileLink").last().click();
      await p.locator("audio").waitFor();
      await p.waitForFunction(
        () => document.querySelector("audio").readyState >= 1,
      );
      await p.locator("audio").evaluate(async (el) => {
        el.muted = true;
        await el.play();
      });
      await p.waitForFunction(
        () => document.querySelector("audio").currentTime > 0,
      );
      await p.getByLabel("Recipient").selectOption("team:1");
      await p
        .getByRole("log")
        .getByText("Group only", { exact: true })
        .waitFor();
      assert.equal(await p.locator(".bubble").count(), 1);
    }, root);
  },
);
test(
  "matched isometric review and offline recovery",
  { timeout: 100000 },
  async () => {
    const root = await mkdtemp(join(output, "review-"));
    await start(
      async (p, id) => {
        const action = (action) =>
          p.evaluate(
            (action) => window.__TAURI_INTERNALS__.invoke("office", { action }),
            action,
          );
        const names = [
          "Engineering",
          "Marketing & Growth",
          "Research",
          "Design",
          "Finance",
        ];
        for (const [slot, name] of names.entries()) {
          const next = await action({
            kind: "department",
            slot,
            name,
            theme: [1, 3, 2, 4, 5][slot],
          });
          for (let i = 0; i < [16, 10, 7, 6, 8][slot]; i++)
            await action({
              kind: "employee",
              name: [
                "Minji",
                "Kai",
                "Ari",
                "Jules",
                "Noor",
                "Ash",
                "Yuna",
                "Finn",
                "Mia",
                "Leo",
                "Jae",
                "Ava",
                "Jin",
                "Max",
                "Sora",
                "Eli",
              ][i],
              team: next.teams[slot].id,
              role: name + " specialist",
              look: (i + slot) % 8,
            });
        }
        await p.reload();
        const sign = p.getByLabel("Engineering · 16", { exact: true });
        await sign.waitFor();
        const metrics = {};
        const sample = async (key) => {
          if (!process.env.PF_PROFILE) return;
          await wait(800);
          metrics[key] = JSON.parse(
            execFileSync(
              "powershell.exe",
              [
                "-NoProfile",
                "-File",
                resolve("tests/measure-office.ps1"),
                "-AppId",
                String(id),
              ],
              { encoding: "utf8", windowsHide: true },
            ),
          );
        };
        await shot(p, "native-overview");
        await sample("overview");
        await sign.click();
        await p.locator(".room .sprite").first().waitFor();
        await shot(p, "native-team");
        await sample("department");
        await p.locator(".toolbar button").first().click();
        await p.locator(".planLaunch").click();
        await sample("planner");
        if (process.env.PF_PROFILE)
          await writeFile(
            join(output, "performance.json"),
            JSON.stringify(metrics, null, 2),
          );
        await p.getByRole("button", { name: "Cancel", exact: true }).click();
        const state = await snapshot(p);
        const tiles = Array(144).fill(-1);
        tiles[112] = 16;
        tiles[113] = 17;
        for (const j of [130, 131, 142, 143]) tiles[j] = 14;
        const plan = {
          kind: "plan",
          floors: [{ name: "QA", tiles, turns: Array(144).fill(0) }],
          revision: state.revision,
          additions: [],
        };
        await assert.rejects(
          action({ ...plan, revision: state.revision - 1 }),
          /stale/,
        );
        for (const j of [118, 119, 129, 141]) tiles[j] = -2;
        await assert.rejects(action(plan), /layout/);
        assert.deepEqual(await snapshot(p), state);
        for (const [width, height] of [
          [900, 640],
          [1280, 720],
          [1920, 1080],
        ]) {
          await p.setViewportSize({ width, height });
          for (const ko of [true, false]) {
            await p.locator("header select").selectOption(ko ? "ko" : "en");
            await p
              .locator(ko ? "html[lang=ko]" : "html[lang=en]")
              .waitFor({ state: "attached" });
            await p.locator(".planLaunch").waitFor();
            assert.ok(
              await p.evaluate(() =>
                [
                  document.body,
                  ...document.querySelectorAll(
                    "header,.composeRow,.toolbar,.stage,aside",
                  ),
                ].every((el) => el.scrollWidth <= el.clientWidth + 1),
              ),
            );
            if (width === 900 && ko) await shot(p, "compact-ko");
          }
        }
      },
      root,
      false,
      !process.env.PF_PROFILE,
    );
  },
);

test("default office uses the five HTML departments and localized labels", async () => {
  const root = await mkdtemp(join(output, "default-"));
  await start(
    async (p) => {
      const data = await snapshot(p);
      assert.deepEqual(
        data.teams.map((t) => t.name),
        ["Engineering", "Marketing & Growth", "Research", "Design", "Finance"],
      );
      assert.equal(data.people.length, 0);
      await shot(p, "default-office");
      const click = (name) =>
        p.getByRole("button", { name, exact: true }).click();
      const map = p.locator("canvas.map"),
        before = await map.boundingBox();
      await click("Hide labels");
      assert.equal(
        await p
          .locator(".sign")
          .first()
          .evaluate((el) => getComputedStyle(el).opacity),
        "0",
      );
      await p.mouse.move(
        before.x + before.width * 0.42,
        before.y + before.height * 0.28,
      );
      await p.locator(".hoverLabel").waitFor({ timeout: 2500 });
      await click("Zoom in");
      let b = await map.boundingBox();
      assert.ok(Math.abs(b.width - before.width * 1.25) < 1);
      const cx = b.x + b.width / 2,
        cy = b.y + b.height / 2;
      await p.mouse.move(cx, cy);
      await p.mouse.down({ button: "middle" });
      await p.mouse.move(cx + 35, cy + 10);
      await p.mouse.up({ button: "middle" });
      await p.waitForFunction(
        (x) =>
          document.querySelector("canvas.map").getBoundingClientRect().left >
          x + 30,
        b.x,
        { timeout: 2500 },
      );
      await click("Recenter");
      const reset = await map.boundingBox();
      assert.ok(
        Math.abs(reset.x - b.x) < 1 && Math.abs(reset.width - b.width) < 1,
      );
      await p.mouse.move(cx, cy);
      await p.mouse.down();
      await p.mouse.move(cx - 50, cy - 10);
      await p.mouse.up();
      await p.waitForFunction(
        (x) =>
          document.querySelector("canvas.map").getBoundingClientRect().left <
          x - 40,
        b.x,
        { timeout: 2500 },
      );
      await click("Recenter");
      await p.mouse.move(cx, cy);
      await p.mouse.wheel(0, 100);
      await p.waitForFunction(
        (w) =>
          Math.abs(
            document.querySelector("canvas.map").getBoundingClientRect().width -
              w,
          ) < 1,
        before.width,
        { timeout: 2500 },
      );
      await click("Reset view");
      await click("Zoom out");
      assert.ok(await p.getByLabel("Zoom out", { exact: true }).isDisabled());
      for (let i = 0; i < 5; i++) await click("Zoom in");
      assert.ok(await p.getByLabel("Zoom in", { exact: true }).isDisabled());
      await click("Reset view");
      await click("Show labels");

      await p.locator("header select").selectOption("ko");
      await p.getByLabel("엔지니어링 · 0").waitFor();
      await p.getByLabel("재무 · 0").waitFor();
    },
    root,
    false,
    false,
    false,
  );
});

test("room filters and empty floor preserve the roster", async () => {
  const root = await mkdtemp(join(output, "filters-"));
  await start(
    async (p) => {
      const click = (name) =>
        p.getByRole("button", { name, exact: true }).click();
      const before = await snapshot(p);
      await click("Plan office");
      assert.equal(await p.getByText("Preview default office").count(), 0);
      await p.getByLabel("Sort rooms").selectOption("az");
      await p.getByLabel("Search rooms").fill("engin");
      await p
        .locator(".planBody button")
        .filter({ hasText: "Engineering" })
        .waitFor();
      assert.equal(
        await p
          .locator(".planBody button")
          .filter({ hasText: "Research" })
          .count(),
        0,
      );
      await p.getByLabel("Search rooms").clear();
      await click("Floors");
      await click("Empty floor");
      await click("Apply");
      await p.locator(".board").waitFor();
      const data = await snapshot(p);
      assert.deepEqual(data.teams, before.teams);
      assert.ok(
        data.floors[0].tiles.every((k) => [-1, 14, 16, 17].includes(k)),
      );
    },
    root,
    false,
    false,
    false,
  );
});

test("profile edits, department roles, firing and historic identity", async () => {
  const root = await mkdtemp(join(output, "people-"));
  await start(async (p) => {
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await dept(p, "Engineering", 1);
    await seedTestModel(p, root);
    await add(p, "Sam", "Platform Lead", 3);
    await click("Profile");
    await click("Edit employee");
    assert.equal(
      await p.locator("select[name=role]").inputValue(),
      "Platform Lead",
    );
    await p.locator("[name=name]").fill("Jamie");
    await p.locator("select[name=role]").selectOption("Backend Engineer");
    await click("Style 9");
    await click("Save changes");
    await p.getByRole("heading", { name: "Jamie" }).waitFor();
    const employee = (await snapshot(p)).people[0];
    assert.equal(employee.look, 8);
    assert.equal(employee.role, "Backend Engineer");
    await shot(p, "employee-profile");
    await click("Fire employee");
    await click("Cancel");
    assert.deepEqual((await snapshot(p)).people, [employee]);
    await p.evaluate(async ({ id, team }) => {
      const invoke = window.__TAURI_INTERNALS__.invoke;
      await invoke("office", {
        action: { kind: "meet", team, topic: "Review", attendees: [id] },
      });
      await invoke("office", {
        action: { kind: "post", team, author: id, body: "Retained memo" },
      });
      await invoke("conversation", {
        request: {
          kind: "send",
          recipient: "person:" + id,
          body: "Retained message",
          files: [],
        },
      });
    }, employee);
    await p.reload();
    await p.getByLabel("Jamie", { exact: true }).click();
    await click("Profile");
    await click("Fire employee");
    await p.getByText(/ends the meeting/).waitFor();
    await click("Confirm firing");
    await p.getByRole("heading", { name: "Owner desk" }).waitFor();
    const data = await snapshot(p);
    assert.equal(data.people.length, 0);
    assert.equal(data.notes[0].author, employee.id);
    assert.equal(data.meetings.length, 0);
    await p
      .getByText(/Former employee/)
      .first()
      .click();
    await p.getByRole("log").getByText("Retained message").waitFor();
    assert.equal(await p.locator(".composer textarea").count(), 0);
    await p.getByLabel("Engineering · 0").click();
    await add(p, "Jo", "Platform Lead", 2);
    const jo = (await snapshot(p)).people[0];
    assert.equal(jo.seat, employee.seat);
    assert.notEqual(jo.id, employee.id);
  }, root);
  await start(async (p) => {
    const data = await snapshot(p);
    assert.equal(data.people[0].name, "Jo");
    assert.equal(data.former[0].name, "Jamie");
    await p.getByLabel("Engineering · 1").click();
    await p.locator("aside .primary").click();
    assert.equal(
      await p
        .locator('select[name=role] option[value="Platform Lead"]')
        .count(),
      1,
    );
  }, root);
});

test("runtime drafts stay offline across restart and archive", async () => {
  const root = await mkdtemp(join(output, "runtime-"));
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).click();
  const objective = "Compare two quotations · 견적 비교";
  await start(async (p) => {
    await dept(p, "Product", 0);
    await seedTestModel(p, root);
    await add(p, "Ari", "Analyst", 0);
    await click(p, "Menu");
    await click(p, "Operations");
    await click(p, "Assignments");
    await p.locator(".assignments select").selectOption({ index: 1 });
    await p.getByLabel("Objective").fill(objective);
    await click(p, "Save draft");
    await p.getByText(objective, { exact: true }).waitFor();
    await shot(p, "runtime-draft");
    await p.locator("header select").selectOption("ko");
    await p.locator("html[lang=ko]").waitFor({ state: "attached" });
  }, root);
  await start(async (p) => {
    await click(p, "메뉴");
    await click(p.locator("#drawer"), "운영");
    await click(p, "배정");
    await p.getByText(objective, { exact: true }).waitFor();
    await click(p, "초안 보관");
    await p
      .getByText(objective, { exact: true })
      .waitFor({ state: "detached" });
    await click(p, "보관함");
    await p.getByText(objective, { exact: true }).waitFor();
    await p.locator(".assignments summary").click();
    assert.equal(await p.locator(".assignments details small").count(), 2);
    await shot(p, "runtime-history-ko");
  }, root);
});

test("provider settings save and remove an isolated Windows key across restart", async () => {
  const root = await mkdtemp(join(output, "providers-"));
  const fake = "test-only-no-live-credential-2048";
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).click();
  await start(
    async (p) => {
      await click(p, "Office settings");
      await click(p, "Systems");
      const picker=p.locator(".modelPicker");
      await picker.locator("summary").click();
      await click(picker,"None");
      await click(p,"Set default");
      await p.getByRole("button",{name:"Set default",exact:true}).evaluate(el=>el.blur());
      assert.equal(await picker.locator("summary").innerText(),"None");
      for (const company of [
        "OpenAI",
        "Anthropic",
        "Google",
        "xAI",
        "Meta AI",
        "TypeSafe",
      ]) {
        await click(p.locator(".familyGrid"), company);
        assert.equal(await p.locator(".keyRow").count(), 2);
        await p.getByLabel("OpenRouter Add key").waitFor();
        await click(p, company + " Add key");
        await p.getByLabel(company + " API key", { exact: true }).waitFor();
        await click(p, "Cancel");
        if (company === "Meta AI") {
          await click(p, "Muse");
          await click(p, "Llama");
          await shot(p, "meta-settings");
        }
      }
      await p.getByText(/Decision checks only/).waitFor();
      assert.equal(
        await p.getByText("Default employee model", { exact: true }).count(),
        0,
      );
      await click(p, "Show all connections");
      await click(p, "OpenAI Add key");
      const key = p.locator(".providers input[type=password]");
      assert.equal(await key.getAttribute("type"), "password");
      await key.fill("bad key");
      await click(p, "Save key");
      await p.locator(".providers [role=status]").waitFor();
      assert.equal(await key.inputValue(), "");
      const paste = (text) => key.evaluate((field, value) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData("text/plain", value);
        field.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true, bubbles: true }));
      }, text);
      await paste("OPENAI_API_KEY=" + fake + "\nOTHER_KEY=bad");
      assert.equal(await key.inputValue(), "");
      await paste("sk-or-wrong-provider-test");
      await click(p, "Check & save");
      await p.getByText(/valid API key/).waitFor({timeout:3000});
      assert.equal(await key.inputValue(), "");
      await paste("  " + fake + "\n");
      assert.equal(await key.inputValue(), fake);
      await click(p, "Save key");
      await p.getByText(/Key saved/).waitFor();
      assert.equal(await p.locator(".providers input[type=password]").count(), 0);
      assert.ok(!(await p.locator("body").innerText()).includes(fake));
      await shot(p, "provider-settings");
      await p.locator("header select").selectOption("ko");
      await p.locator("html[lang=ko]").waitFor({ state: "attached" });
    },
    root,
    false,
    false,
  );
  assert.ok(
    !(
      await readFile(
        join(
          root,
          "companies",
          (await readdir(join(root, "companies"))).find((name) =>
            name.endsWith(".db"),
          ),
        ),
      )
    ).includes(Buffer.from(fake)),
  );
  await start(
    async (p) => {
      await click(p, "사무실 설정");
      await click(p, "시스템");
      await p.getByText(/키 저장됨/).waitFor();
      await click(p, "연결 해제");
      await click(p, "키 삭제");
      await p
        .getByRole("button", { name: "OpenAI 키 추가", exact: true })
        .waitFor();
      assert.equal(await p.locator(".keyRow").count(), 7);
    },
    root,
    false,
    false,
  );
});

test("provider sidebar keeps the standard width", async () => {
  await start(
    async (p) => {
      const click = (name) =>
        p.getByRole("button", { name, exact: true }).click();
      const tabs = () =>
        p.locator("aside > .teamNav button").evaluateAll((nodes) =>
          nodes.map((n) => {
            const { x, y, width, height } = n.getBoundingClientRect();
            return { x, y: y + n.closest("aside").scrollTop, width, height };
          }),
        );
      const width = () =>
        p.locator("aside").evaluate((el) => el.getBoundingClientRect().width);
      for (const size of [viewport, { width: 900, height: 640 }]) {
        await p.setViewportSize(size);
        await click("Menu");
        await p
          .locator("#drawer")
          .getByRole("button", { name: "Operations", exact: true })
          .click();
        const positions = await tabs();
        assert.equal(positions.length, 3);
        await click("Office settings");
        await click("General");
        assert.deepEqual(await tabs(), positions);
        const gap = () =>
          p
            .locator("aside > .teamNav")
            .evaluate(
              (nav) =>
                nav.nextElementSibling
                  .querySelector("summary,label")
                  .getBoundingClientRect().top -
                nav.getBoundingClientRect().bottom,
            );
        const initialGap = await gap();
        const expected = await width();
        await click("Systems");
        const summary = p
          .locator("summary")
          .filter({ hasText: "AI providers" });
        for (const action of [
          async () => {},
          () => summary.click(),
          () => summary.click(),
          () => click("Meta AI"),
          () => click("Meta AI Add key"),
          () => click("Cancel"),
          () => click("Data"),
        ]) {
          await action();
          assert.equal(await width(), expected);
          assert.deepEqual(await tabs(), positions);
          assert.ok(Math.abs((await gap()) - initialGap) <= 2);
          assert.ok(
            await p
              .locator("aside")
              .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
          );
        }
      }
    },
    await mkdtemp(join(output, "provider-width-")),
    false,
    false,
  );
});

test(
  "local owner login protects the office across lock, restart and recovery",
  { timeout: 120000 },
  async () => {
    const root = await mkdtemp(join(output, "owner-"));
    const launch = (fn) => start(fn, root, false, false, false, true);
    const pass = "Test-only";
    let recovery;
    const next = (p) => p.locator(".enter").click();
    const locked = async (p) => {
      for (const command of [
        "office",
        "runtime",
        "providers",
        "material",
        "conversation",
        "companies",
      ])
        assert.equal(
          await p.evaluate(
            (command) =>
              window.__TAURI_INTERNALS__.invoke(command, {}).catch(String),
            command,
          ),
          "locked",
        );
    };
    await launch(async (p) => {
      p.setDefaultTimeout(16000);
      await p.locator(".skyline .enter").waitFor();
      await locked(p);
      assert.ok((await p.locator(".enter").boundingBox()).width > 300);
      await shot(p, "owner-start");
      await p.fill("[name=username]", "Taylor");
      await p.fill("[name=password]", "no local owner yet");
      await p.getByRole("button", { name: /Sign in/ }).click();
      await p
        .getByRole("alert")
        .filter({ hasText: "No local owner" })
        .waitFor();
      await locked(p);
      await p.getByRole("button", { name: "Create account" }).click();
      await next(p);
      await p.fill("[name=username]", "Taylor");
      await p.fill("[name=password]", pass.slice(0, 8));
      await p.fill("[name=confirm]", pass.slice(0, 8));
      await next(p);
      const hint = p.locator("#password-hint");
      assert.equal(await hint.locator(".unmet").count(), 1);
      assert.equal(await hint.locator(".met").count(), 2);
      await p.fill("[name=password]", "abcdefghi");
      await next(p);
      assert.match(await hint.locator(".unmet").innerText(), /digit/);
      await p.fill("[name=password]", pass);
      assert.equal(await hint.locator(".met").count(), 3);
      assert.equal(await hint.locator(".met span").first().innerText(), "✓");
      assert.equal(await p.getByRole("alert").count(), 0);
      await p.fill("[name=confirm]", pass);
      await p.locator("#confirm-hint .met").waitFor();
      await next(p);
      await shot(p, "owner-badge");
      await p.locator(".picker button").last().click();
      await next(p);
      recovery = await p.locator("code").innerText();
      await p.check(".tick input");
      await next(p);
      await p.locator(".selection .enter").waitFor();
      await p.locator("[name=company]").waitFor();
      assert.deepEqual(
        (await readdir(root)).filter(
          (f) => f === "companies" || f === "office.db",
        ),
        [],
      );
      assert.equal(
        await p.evaluate(() =>
          window.__TAURI_INTERNALS__
            .invoke("office", { action: { kind: "load" } })
            .catch(String),
        ),
        "no_company",
      );
    });
    await launch(async (p) => {
      p.setDefaultTimeout(16000);
      await p.fill("[name=username]", "Taylor");
      await p.fill("[name=password]", pass);
      await next(p);
      await p.locator("[name=company]").waitFor();
      assert.equal(await p.locator(".pickCompany").count(), 0);
      assert.equal(await p.inputValue("[name=company]"), "Pocket Firm");
      await p.fill("[name=company]", "First Firm");
      await next(p);
      await next(p);
      await next(p);

      await p.locator(".board").waitFor();
      await p.getByRole("button", { name: "Log out", exact: true }).click();
      await p.locator("[name=username]").waitFor();
      await locked(p);
    });
    await launch(async (p) => {
      p.setDefaultTimeout(16000);
      await p.fill("[name=username]", "Taylor");
      await shot(p, "owner-login");
      await p.fill("[name=password]", "incorrect");
      await next(p);
      await p.locator("[role=alert]").waitFor();
      await locked(p);
      await p.fill("[name=password]", pass);
      await p.check(".tick input");
      await next(p);
      await p.locator(".selection .enter").waitFor();
    });
    await launch(async (p) => {
      p.setDefaultTimeout(16000);
      await p.locator(".selection .enter").waitFor();
      await p.getByRole("button", { name: "Sign out" }).click();
      await p.locator(".skyline .textLink").click();
      await p.fill("[name=username]", "Taylor");
      await p.fill("[name=code]", recovery);
      await p.fill("[name=password]", pass + "2");
      await p.fill("[name=confirm]", pass + "2");
      await next(p);
      await p.check(".tick input");
      await next(p);
      await p.locator(".selection .enter").waitFor();
      await p.getByRole("button", { name: "Sign out" }).click();
      await p.locator("[name=username]").waitFor();
      await locked(p);
    });
    await launch(async (p) => {
      p.setDefaultTimeout(16000);
      await p.fill("[name=username]", "Taylor");
      await p.fill("[name=password]", pass + "2");
      await next(p);
      await p.locator(".selection .enter").waitFor();
      await p.getByRole("button", { name: /Create another/ }).click();
      await p.fill("[name=company]", "Second Firm");
      await next(p);
      await p.getByRole("button", { name: /Empty floor/ }).click();
      await next(p);
      await next(p);

      await p.locator(".board").waitFor();
      const second = await snapshot(p);
      assert.equal(second.name, "Second Firm");
      assert.equal(second.teams.length, 0);
      assert.equal(second.floors[0].tiles.includes(12), false);
      await p.getByRole("button", { name: "Log out", exact: true }).click();
      await p.fill("[name=username]", "Taylor");
      await p.fill("[name=password]", pass + "2");
      await next(p);
      await p.locator(".pickCompany").filter({ hasText: "First Firm" }).click();
      await next(p);
      await p.locator(".board").waitFor();
      const office = await snapshot(p);
      assert.equal(office.name, "First Firm");
      assert.equal(office.teams.length, 5);
      assert.equal(office.executives.find((e) => e.role === "ceo").look, 1);
      const firstId = await p.evaluate(
        async () =>
          (
            await window.__TAURI_INTERNALS__.invoke("companies", {
              request: { kind: "list" },
            })
          ).items[0].id,
      );
      await p
        .getByRole("button", { name: "Office settings", exact: true })
        .click();
      assert.equal(
        await p
          .locator("aside")
          .getByRole("button", { name: "Log out" })
          .count(),
        0,
      );
      assert.equal(
        await p
          .locator(
            'header button[aria-label="Office settings"] + button[aria-label="Log out"] svg',
          )
          .count(),
        1,
      );
      await p.getByRole("button", { name: "Log out" }).click();
      await p.locator("[name=username]").waitFor();
      await locked(p);
      await p.getByRole("button", { name: "Create account" }).click();
      await next(p);
      await p.fill("[name=username]", "Taylor");
      await p.locator("#username-error").waitFor();
      assert.equal(await p.locator("code").count(), 0);
      await p.fill("[name=username]", "Sam");
      await p.locator("#username-error").waitFor({ state: "detached" });
      const buttons = p.locator(".passwordRow button");
      assert.deepEqual(await buttons.allTextContents(), ["Show", "Show"]);
      const colors = await buttons.evaluateAll((els) =>
        els.map((el) => getComputedStyle(el).color),
      );
      assert.equal(colors[0], colors[1]);
      await buttons.last().click();
      assert.equal(
        await p.locator("[name=confirm]").getAttribute("type"),
        "text",
      );
      assert.equal(
        await p.locator("[name=password]").getAttribute("type"),
        "password",
      );
      await buttons.last().click();
      await p.fill("[name=password]", "Sam-secret-2");
      await p.fill("[name=confirm]", "Sam-secret-2");
      await next(p);
      await next(p);
      const secondCode = await p.locator("code").innerText();
      await p.check(".tick input");
      await next(p);
      await p.locator("[name=company]").waitFor();
      assert.equal(await p.locator(".pickCompany").count(), 0);
      assert.equal(
        await p.evaluate(
          (id) =>
            window.__TAURI_INTERNALS__
              .invoke("companies", { request: { kind: "open", id } })
              .catch(String),
          firstId,
        ),
        "missing_company",
      );
      await p.fill("[name=company]", "Sam Studio");
      await next(p);
      await next(p);
      await next(p);
      await p.locator(".board").waitFor();
      assert.equal((await snapshot(p)).name, "Sam Studio");
      await p.getByRole("button", { name: "Log out", exact: true }).click();
      await p.locator("[name=username]").waitFor();
      const result = await p.evaluate(
        (code) =>
          window.__TAURI_INTERNALS__
            .invoke("account", {
              request: {
                kind: "reset",
                username: "Taylor",
                code: code.replaceAll("-", ""),
                recovery: crypto.randomUUID().replaceAll("-", ""),
                password: "other-pass-1",
              },
            })
            .catch(String),
        secondCode,
      );
      assert.equal(result, "denied");
      await locked(p);
      await p.fill("[name=username]", "Taylor");
      await p.fill("[name=password]", pass + "2");
      await next(p);
      await p.locator(".pickCompany").first().waitFor();
      assert.equal(await p.locator(".pickCompany").count(), 2);
      assert.equal(await p.getByText("Sam Studio").count(), 0);
    });
  },
);

test("setup language dropdown updates the next screen", async () => {
  const root = await mkdtemp(join(output, "language-"));
  await start(
    async (p) => {
      await p.getByRole("button", { name: "Create account" }).click();
      const picker = p.locator(".entry select");
      await picker.waitFor();
      assert.equal(await p.getByRole("combobox").count(), 1);
      assert.deepEqual(await picker.locator("option").allTextContents(), [
        "English",
        "한국어",
      ]);
      await picker.selectOption("ko");
      await p.getByRole("heading", { name: "언어 선택" }).waitFor();
      await p.locator(".enter").click();
      await p.getByRole("heading", { name: "계정 만들기" }).waitFor();
      assert.equal(await p.locator(".loginHead select").inputValue(), "ko");
      await p.locator(".loginHead select").selectOption("en");
      await p.getByRole("heading", { name: "Create your account" }).waitFor();
    },
    root,
    false,
    false,
    false,
    true,
  );
});
