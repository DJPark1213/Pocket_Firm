import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { build } from "esbuild";
import { existsSync } from "node:fs";

const primary = { provider: "openai", model: "alpha" };
const catalog = {
  defaultModel: primary,
  connections: [
    { provider: "openai", health: "verified", models: ["alpha"] },
    {
      provider: "openrouter",
      health: "verified",
      models: ["vendor/beta", "openrouter/auto"],
      unsupported: ["openrouter/auto"],
      prices: { "vendor/beta": { input: 0.0000005, output: 0.000002 } },
    },
    { provider: "typesafe", health: "verified", models: ["jev-test"] },
  ],
};
async function mount(browser, props, settings = false) {
  const page = await browser.newPage();
  page.setDefaultTimeout(3500);
  await page.setContent(
    '<div id="root"><aside><form class="personForm"></form></aside></div>',
  );
  await page.evaluate(
    ({ catalog, props }) => {
      window.props = props;
      window.__TAURI_INTERNALS__ = {
        invoke: async (cmd, { request }) => {
          if (cmd !== "providers" || request.kind !== "list")
            throw Error("Unexpected IPC");
          return catalog;
        },
      };
    },
    { catalog, props },
  );
  const bundle = await build({
    stdin: {
      contents:
        "import {createRoot} from 'react-dom/client'; import './src/office.css'; import './src/shell.css'; import {Roles} from './src/Roles'; import Providers,{ConnectionAlert,EmployeeModel} from './src/Providers'; createRoot(document.querySelector('form')).render(" +
        (props.people
          ? '<ConnectionAlert {...window.props} teamName={()=> "Engineering"} edit={p=>window.edited=p.id}/>'
          : settings
            ? "<Providers ko={false}/>"
            : '<><label>Name<input name="name"/></label><Roles office={{language:"en",people:[],former:[]}} team={{id:1,theme:1}}/><EmployeeModel {...window.props}/></>') +
        ");",
      resolveDir: process.cwd(),
      loader: "tsx",
    },
    bundle: true,
    write: false,
    outdir: "test-results",
    jsx: "automatic",
  });
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  return page;
}

async function checkModelLayout(page) {
  await page.locator(".modelField summary").waitFor();
  for (const width of [960, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const fields = await page
      .locator("[name=name],[name=role],.modelField summary")
      .evaluateAll((nodes) =>
        nodes.map((node) => {
          const r = node.getBoundingClientRect(),
            s = getComputedStyle(node);
          return [
            r.x,
            r.width,
            Math.round(r.height),
            s.backgroundColor,
            s.fontSize,
            s.color,
            s.borderRadius,
          ];
        }),
      );
    assert.equal(fields.length, 3);
    assert.deepEqual(fields[2], fields[1]);
    assert.deepEqual(fields[2].slice(0, 2), fields[0].slice(0, 2));
    assert.equal(
      (await page.locator(".modelLabel").boundingBox()).x,
      fields[0][0],
    );
  }
  assert.doesNotMatch(
    await page.innerText("form"),
    /Company default|Model capabilities|fixed when hired/,
  );
}

test("employee model defaults, override, matching form layout, explicit clear and disconnected edit", async () => {
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({
    headless: true,
    executablePath: existsSync(edge) ? edge : undefined,
  });
  try {
    const p = await mount(browser, { editing: false, ko: false });
    await checkModelLayout(p);
    const existing = await mount(browser, {
      editing: true,
      ko: false,
      saved: { ...primary, connected: true },
    });
    await checkModelLayout(existing);
    const alerts = await mount(browser, {
      ko: false,
      people: [
        { id: 1, name: "Minji", seat: 0, team: 1 },
        { id: 2, name: "Kai", seat: 1, team: 1 },
      ],
    });
    const card = alerts.locator("article.connectionAlert");
    await card.waitFor();
    assert.equal(await alerts.locator("article").count(), 1);
    assert.ok(await card.getByText("Minji").isHidden());
    await card.getByText("Affected employees · 2").click();
    assert.equal(await card.locator("li").count(), 2);
    assert.match(await card.innerText("ul"), /Engineering · Desk 1/);
    await card.getByRole("button", { name: "Edit Kai" }).click();
    assert.equal(await alerts.evaluate(() => window.edited), 2);
    assert.equal(await card.getByText("AI providers").count(), 0);
    const selection = async () =>
      JSON.parse(await p.locator("[name=assignment]").inputValue());
    assert.deepEqual(await selection(), {
      mode: "fixed",
      ...primary,
    });
    await p.locator(".modelPicker summary").click();
    assert.equal(await p.locator(".modelMenu button").count(), 3);
    await p.getByLabel("Search models").fill("beta");
    await p
      .locator(".modelMenu button")
      .filter({ hasText: "vendor/beta" })
      .click();
    assert.match(await p.innerText(".modelPicker summary"), /0\.50/);
    await checkModelLayout(p);
    assert.equal(await p.locator("input[type=number]").count(), 0);
    assert.deepEqual(await selection(), {
      mode: "fixed",
      provider: "openrouter",
      model: "vendor/beta",
    });
    await p.locator(".modelPicker summary").click();
    await p.locator(".modelMenu button").first().click();
    assert.deepEqual(await selection(), { mode: "none" });
    const saved = { provider: "anthropic", model: "offline", connected: false };
    const edit = await mount(browser, { editing: true, saved, ko: false });
    await edit.getByText(/Saved model kept/).waitFor();
    assert.equal(await edit.locator("[name=assignment]").count(), 0);
    await edit.locator(".modelPicker summary").click();
    await edit.locator(".modelMenu button").first().click();
    assert.equal(
      await edit.locator("[name=assignment]").inputValue(),
      JSON.stringify({ mode: "none" }),
    );
    const profile = await mount(browser, {
      editing: true,
      saved,
      ko: true,
      readOnly: true,
    });
    await profile.getByText(/사용 불가/).waitFor();
    assert.match(await profile.innerText("article"), /offline/);
    const settings = await mount(browser, {}, true);
    await settings.locator(".modelPicker summary").click();
    await settings.getByLabel("Connection type").selectOption("direct");
    assert.equal(await settings.locator(".modelMenu button").count(), 2);
    assert.match(await settings.innerText(".modelMenu"), /alpha/);
  } finally {
    await browser.close();
  }
});

test("connection indicators, direct chat and assignment gate", async () => {
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({
    headless: true,
    executablePath: existsSync(edge) ? edge : undefined,
  });
  try {
    const p = await browser.newPage();
    p.setDefaultTimeout(3500);
    await p.setContent('<div id="root"><main></main></div>');
    const bundle = await build({
      stdin: {
        contents: `
      import {createRoot} from 'react-dom/client';
      import {useChat,Composer} from './src/Chat';
      import Board from './src/Board';
      import Assignments from './src/Assignments';
      import './src/office.css';
      import './src/shell.css';
      window.__TAURI_INTERNALS__={invoke:async()=>[]};
      const office={teams:[{id:1,theme:1,name:'Eng',slot:0}],language:'en',people:[{id:1,team:1,name:'Alex',seat:0,look:0},{id:2,team:1,name:'Jo',seat:1,look:1,assignment:{connected:true}}],notes:[],meetings:[],executives:[],former:[]};
      function Fixture({connected=false}){
        office.people[0].assignment={connected};
        const chat=useChat(office);
        return <><section><Board office={office} page={0}/><Composer chat={chat} thread={chat.choose}/></section><aside className="thread"><Assignments office={office}/><Composer chat={chat.employee(1)}/></aside></>
      }
      const root=createRoot(document.querySelector('main'));
      window.reconnect=()=>root.render(<Fixture connected/>);
      root.render(<Fixture/>);
    `,
        resolveDir: process.cwd(),
        loader: "tsx",
      },
      bundle: true,
      write: false,
      outdir: "test-results",
      jsx: "automatic",
    });
    for (const file of bundle.outputFiles)
      if (file.path.endsWith(".css"))
        await p.addStyleTag({ content: file.text });
      else await p.addScriptTag({ content: file.text });
    await p.locator(".sprite .aiOffline").first().waitFor();
    assert.equal(await p.locator(".sprite .aiOffline").count(), 1);
    assert.ok(await p.getByLabel("Message employee").isEnabled());
    assert.ok(await p.locator("aside .send").isDisabled());
    assert.ok(await p.getByLabel("Shared message").isEnabled());
    await p.getByLabel("Recipient").selectOption("person:1");
    assert.ok(await p.getByLabel("Shared message").isEnabled());
    assert.ok(await p.locator("section .send").isDisabled());
    assert.equal(await p.locator(".aiWarning").count(), 2);
    for (const width of [1440, 960]) {
      await p.setViewportSize({ width, height: 800 });
      const aligned = await p.locator(".aiWarning").evaluateAll((nodes) =>
        nodes.every((node) => {
          const box = node.getBoundingClientRect(),
            composer = node.nextElementSibling.getBoundingClientRect();
          return (
            getComputedStyle(node).position === "static" &&
            Math.abs(box.left - composer.left) < 1 &&
            Math.abs(box.right - composer.right) < 1 &&
            composer.top >= box.bottom &&
            composer.top - box.bottom <= 10 &&
            node.scrollWidth <= node.clientWidth
          );
        }),
      );
      assert.ok(
        aligned,
        "warnings should wrap directly above their own composer",
      );
    }
    await p.getByLabel("Recipient").selectOption("person:2");
    assert.ok(await p.getByLabel("Shared message").isEnabled());
    assert.equal(await p.locator("section .aiWarning").count(), 0);
    assert.equal(await p.locator("aside .aiWarning").count(), 1);
    await p.getByLabel("Objective").fill("Review");
    await p.locator(".assignments select").selectOption("1");
    assert.ok(await p.getByText("Save draft").isDisabled());
    assert.match(
      await p.innerText(".assignments [role=alert]"),
      /AI not connected/,
    );
    await p.locator(".assignments select").selectOption("2");
    assert.ok(await p.getByText("Save draft").isEnabled());
    await p.evaluate(() => window.reconnect());
    await p.locator("aside .aiWarning").waitFor({ state: "detached" });
    assert.ok(await p.getByLabel("Message employee").isEnabled());
  } finally {
    await browser.close();
  }
});
