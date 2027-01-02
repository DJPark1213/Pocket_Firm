import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { build } from "esbuild";
import { existsSync } from "node:fs";

test("review selector, scoped progress, local files, retained drafts and bilingual recovery", async () => {
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({
    headless: true,
    executablePath: existsSync(edge) ? edge : undefined,
  });
  try {
    const p = await browser.newPage({ viewport: { width: 960, height: 760 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(3000);
    await p.route("http://localhost/**", (r) =>
      r.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }),
    );
    await p.goto("http://localhost/");
    const bundle = await build({
      stdin: {
        contents: `
import {createRoot} from 'react-dom/client';
import {useState} from 'react';
import {useChat,Thread,Composer,ScenarioSelector} from './src/Chat';
import './src/office.css'; import './src/shell.css';
window.calls=[];window.waiters={};window.historyRows={};
window.__TAURI_INTERNALS__={
transformCallback:()=>1,unregisterCallback:()=>{},
invoke:async(cmd,args)=>{
if(cmd==="conversation") return window.historyRows[args.request.recipient]||[];
if(cmd==="review_stop"){
 window.stops ??= [];
 window.stops.push(args);
 return;
}
if(cmd==="review_continue"){
 const {employee,key,progress}=args;
 progress.onmessage({employee,key,delta:" continued"});
 window.historyRows["person:"+employee]=[{body:"interrupt",id:3,speaker:"owner",status:"completed",key,files:[],created:1},{body:"Working 1 continued",id:4,speaker:"employee",key,files:[],created:1}];
 return;
}
if(cmd!=="review_send") throw Error(cmd);
const {input,progress}=args;
window.calls.push(input);
if(input.scenario==="network") throw "network";
const {key,employee}=input;
progress.onmessage({key,employee:999,delta:"WRONG"});
progress.onmessage({key,employee,delta:"Working "+employee});
await new Promise(r=>window.waiters[employee]=r);
if(input.scenario==="interrupted") throw "interrupted";
window.historyRows["person:"+employee]=[{body:input.text,id:1,speaker:"owner",status:"completed",key,files:[],created:1},{body:"Answer "+employee,id:2,speaker:"employee",key,files:[],created:1,omitted:true}];
if(input.scenario==="long")throw "lost_acknowledgement";
}};
function UI(){
const [id,set]=useState(1), [language,lang]=useState('en');
window.switchPerson=set;window.lang=lang;
const people=[1,2].map(id=>({id,name:'Person '+id,team:1,assignment:{connected:true}}));
const chat=useChat({people,language,teams:[{id:1,name:'Engineering'}]},true);
return <><header><ScenarioSelector chat={chat}/></header><main><section><Composer chat={chat} thread={chat.choose}/></section>
{ id && <aside className="thread"><Thread key={id} chat={chat.employee(id)}/><Composer chat={chat.employee(id)}/></aside>}</main></>}
createRoot(document.getElementById("root")).render(<UI/>);
`,
        loader: "tsx",
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
      outdir: "test-results",
      jsx: "automatic",
    });
    for (const f of bundle.outputFiles)
      if (f.path.endsWith(".css")) await p.addStyleTag({ content: f.text });
      else await p.addScriptTag({ content: f.text });
    const select = p.locator("header select"),
      draft = p.locator("aside textarea"),
      send = p.locator("aside .send");
    await select.waitFor();
    assert.equal(await select.locator("option").count(), 13);
    await select.selectOption("disconnected");
    await draft.fill("first");
    assert.ok(await send.isDisabled());
    await select.selectOption("network");
    await draft.press("Enter");
    await p.getByText(/Connection failed/).waitFor();
    assert.equal(await draft.inputValue(), "first");
    await p.locator("aside .aiWarning button").press("Enter");
    await select.selectOption("streaming");
    await draft.press("Enter");
    await p.getByText("Working 1", { exact: false }).waitFor();
    assert.equal(await p.getByText(/WRONG/).count(), 0);
    await p.evaluate(() => window.switchPerson(2));
    await p.locator("aside .chatReady").waitFor();
    await draft.fill("second");
    await draft.press("Enter");
    await p.getByText(/Working 2/).waitFor();
    await p.evaluate(() => window.waiters[1]());
    await p.getByText(/Working 2/).waitFor();
    assert.equal(await p.getByText(/Answer 1/).count(), 0);
    await p.evaluate(() => window.switchPerson(null));
    await p.locator("aside").waitFor({ state: "detached" });
    await p.evaluate(() => window.waiters[2]());
    await p.evaluate(() => window.switchPerson(1));
    await p.getByText("Answer 1").waitFor();
    await p.getByText("Earlier context omitted").waitFor();
    await p.locator("aside .composeRow button").first().press("Enter");
    await p.locator("aside input[type=file]").setInputFiles({
      name: "note.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("local"),
    });
    await p.getByRole("button", { name: "Attach", exact: true }).press("Enter");
    await draft.fill("files");
    await draft.press("Enter");
    assert.equal(await p.evaluate(() => window.calls.length), 3);
    await p.getByText("Send text only").press("Enter");
    await p.waitForFunction(() => window.calls.length === 4);
    assert.ok(
      await p.evaluate(
        () => window.calls[3].textOnly && window.calls[3].files.length === 1,
      ),
    );
    await p.evaluate(() => window.waiters[1]());
    await draft.waitFor();
    await select.selectOption("long");
    await draft.fill("lost ack");
    await draft.press("Enter");
    await p.waitForFunction(() => window.calls.length === 5);
    await p.evaluate(() => window.waiters[1]());
    await p.getByRole("log").getByText("lost ack", { exact: true }).waitFor();
    await p.waitForFunction(
      () => !document.querySelector("aside textarea").disabled,
    );
    assert.equal(await draft.inputValue(), "");
    assert.equal(await p.locator("aside .aiWarning").count(), 0);
    await select.selectOption("interrupted");
    await draft.fill("interrupt");
    await draft.press("Enter");
    await p.waitForFunction(() => window.calls.length === 6);
    assert.ok(await draft.evaluate((el) => el === document.activeElement));
    await p.keyboard.type("my next question");
    await p.evaluate(() => window.waiters[1]());
    await p.getByRole("button", { name: "Continue generating" }).press("Enter");
    await p.getByText("Working 1 continued", { exact: true }).waitFor();
    assert.equal(await draft.inputValue(), "my next question");
    assert.equal(await p.evaluate(() => window.calls.length), 6);
    await select.selectOption("slow");
    await draft.press("Enter");
    await p.waitForFunction(() => window.calls.length === 7);
    await p.evaluate(() => (window.oldReply = window.waiters[1]));
    await p.keyboard.type("include pricing");
    await p.keyboard.press("Enter");
    await p.waitForFunction(() => window.calls.length === 8);
    assert.ok(
      await p.evaluate(
        () =>
          window.calls[7].steerFrom === window.calls[6].key &&
          window.calls[7].text === "include pricing" &&
          window.stops[0].steer,
      ),
    );
    await p.evaluate(() => window.oldReply());
    await p.keyboard.type("unsent draft");
    await p.getByRole("button", { name: "Stop generating" }).press("Enter");
    await p.waitForFunction(() => window.stops.length === 2);
    assert.equal(await draft.inputValue(), "unsent draft");
    assert.equal(await p.evaluate(() => window.stops[1].steer), false);
    await p.evaluate(() => window.lang("ko"));
    await select.selectOption("disabled");
    await p.getByText(/모델 비활성화/).waitFor();
    assert.ok(await send.isDisabled());
    assert.ok(await draft.isEnabled());
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
