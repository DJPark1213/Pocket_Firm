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
    assert.equal(await select.locator("option").count(), 17);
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
    await p.getByText(/Working 1/).waitFor({state:"hidden"}); assert.equal(await p.locator("aside .chatReady").count(), 0);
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

test("offline readiness, bounded preview and single-use owner confirmation with simulated IPC", async () => {
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({
    headless: true,
    executablePath: existsSync(edge) ? edge : undefined,
  });
  try {
    const p = await browser.newPage({ viewport: { width: 960, height: 740 } });
    p.setDefaultTimeout(3500);
    await p.route("**/*", (r) => r.abort());
    await p.setContent('<div id="root"></div>');
    const built = await build({
      stdin: {
        loader: "tsx",
        resolveDir: process.cwd(),
        contents: `
import {createRoot} from "react-dom/client";
import {ChatTrial} from "./src/ChatTrial";
import "./src/shell.css";
window.steps=[];
window.__TAURI_INTERNALS__={invoke:async(cmd,{action})=>{
  if(cmd!=="chat_trial")throw Error("unexpected");
  window.steps.push(action.kind);
  if(action.kind==="initialize"){window.installed=true;return;}
  if(action.kind==="preview"){
    if(!window.installed)throw "setup";
    if(action.cap<5376)throw "cap";
    return {token:"demo",enabled:!!window.allow,maximum:5376,model:"claude-haiku-4-5-20251001",provider:"anthropic",input:4096,output:256,remaining:25000000,pending:0};
  }
  if(action.kind==="approve"&&action.token==="demo"&&window.allow)
    return {status:"completed",input:16,output:5,cost:41,basis:"estimated"};
  throw Error("unexpected");
}};
const root=createRoot(document.getElementById('root'));
window.render=(ko)=>root.render(<ChatTrial key={String(ko)} name="Test" employee={42} ko={ko} refresh={()=>{}}/>);
window.render(false);
`,
      },
      bundle: true,
      write: false,
      jsx: "automatic",
      outdir: "test-results",
    });
    for (const f of built.outputFiles)
      if (f.path.endsWith(".css")) await p.addStyleTag({ content: f.text });
      else await p.addScriptTag({ content: f.text });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).press("Enter");
    await click("Check AI readiness");
    await click("Check offline");
    await click("Create local ledger");
    await p.getByText(/Live trials are locked/).waitFor();
    assert.equal(await p.getByText(/Approve one paid call/).count(), 0);
    await p.locator("select").last().selectOption("5000");
    await click("Check offline");
    await p.getByText(/higher limit/).waitFor();
    await p.evaluate(() => (window.allow = true));
    await p.locator("select").last().selectOption("6000");
    await click("Check offline");
    await p.getByText(/0.005376/).waitFor();
    assert.equal(
      await p.evaluate(() => window.steps.includes("approve")),
      false,
    );
    await click("Approve one paid call");
    await p.getByText(/0.000041/).waitFor();
    assert.equal(
      await p.evaluate(
        () => window.steps.filter((s) => s === "approve").length,
      ),
      1,
    );
    await click("Close");
    await p.evaluate(() => window.render(true));
    await click("AI 준비 상태 확인");
    await click("오프라인 확인");
    await p.getByText(/최대 API 사용료/).waitFor();
    assert.equal(
      await p
        .locator("dialog")
        .evaluate((el) => el.scrollWidth > el.clientWidth),
      false,
    );
  } finally {
    await browser.close();
  }
});


test("normal employee chat is quiet when ready and asks only for elevated spend",async()=>{
 const b=await chromium.launch({headless:true})
 try{
 const p=await b.newPage();p.setDefaultTimeout(3000)
 await p.route("**/*",r=>r.fulfill({contentType:'text/html',body:'<div id=root></div>'}));await p.goto('http://localhost/');p.on('pageerror',e=>console.log(e.message))
 await p.setContent('<div id="root"></div>')
 const built=await build({stdin:{resolveDir:process.cwd(),loader:"tsx",contents:`
 import {createRoot} from "react-dom/client"
 import {useChat,Thread,Composer} from "./src/Chat"
 import {Finance} from "./src/LiveChat"
 import "./src/office.css";import "./src/shell.css"
 const office={language:"en",teams:[{id:1,name:"Engineering"}],people:[{id:1,team:1,name:"Minji",assignment:{model:"demo",connected:true}}]}
 let enabled=false
 window.sent=[]
 window.__TAURI_INTERNALS__={transformCallback:()=>1,unregisterCallback:()=>{},invoke:async(cmd,{action:a,request,progress})=>{
 if(cmd==="conversation")return request.kind==="read"?[{id:1,speaker:"owner",body:"Pilot",created:1,files:[]}]:[]
 if(a.kind==="settings")return {enabled,disabled:[],threshold:50000,daily:1e6,monthly:1e7,usage:[0,0]}
 if(a.kind==="save"){enabled=a.enabled;return}
 if(a.kind==="manage"&&a.op==="deleteOther")window.other=a.id;
 if(a.kind==="manage"&&a.op==="delete")window.deleted=a.id;
 if(a.kind==="manage")return a.op==="preview"?[{role:"Owner",text:a.body}]:{items:[{id:1,body:"Pilot"}],topics:[{id:12,title:"Release"},{id:14,title:"Old",archived:true},{id:15,title:'',empty:true}]}
 if(a.kind==="prepare")return {ask:a.output===16384,model:"demo",maximum:90000,token:"one",provider:"demo"}
 if(a.kind==="send"){window.sent.push(a.text);progress.onmessage({employee:1,key:a.key,delta:"reply"});return}
 throw Error(cmd)
 }}
 function Demo(){const c=useChat(office).employee(1);return <main><section><Finance office={office}/></section><aside className="thread"><Thread chat={c}/><Composer chat={c}/></aside></main>}
 createRoot(document.getElementById('root')).render(<Demo/>)
 `},bundle:true,write:false,jsx:"automatic",outdir:"test-results"})
 for(const f of built.outputFiles)if(f.path.endsWith(".css"))await p.addStyleTag({content:f.text});else await p.addScriptTag({content:f.text})
 const click=name=>p.getByRole('button',{name,exact:true}).click()
 await p.getByText('Local only',{exact:true}).waitFor()
 await p.getByLabel('Enable paid employee chat').check()
 await click('Save spending controls')
 const mode=p.getByLabel('Response length');await mode.waitFor()
 for(const width of [960,1440]){
 await p.setViewportSize({width,height:760})
 const fit=await mode.evaluate(el=>{const row=el.closest('.composeRow'),box=el.getBoundingClientRect(),draft=row.querySelector('textarea').getBoundingClientRect();const controls=[...row.querySelectorAll('button,select')].map(n=>n.getBoundingClientRect());return [box.top-draft.bottom,row.scrollWidth-row.clientWidth,controls.every(n=>n.top===box.top&&n.height===box.height)]})
 assert.ok(fit[0]>=0&&fit[0]<=5&&fit[1]<=1&&fit[2],JSON.stringify(fit))
 }
 assert.equal(await p.getByText(/Ready|Live preview|What the AI sees|Local only/).count(),0)
 await p.locator('.bubble').click({button:'right'})
 await p.getByRole('button',{name:'Pin',exact:true}).waitFor()
 await p.keyboard.press('Escape')
 const draft=p.locator('.composer textarea')
 await draft.fill('first')
 await click('Conversation options');await click('Manage context');await click('View next AI request')
 await p.locator('dialog[open]').getByText(/first/).waitFor()
 await p.keyboard.press('Escape');await draft.press('Enter')
 await p.waitForFunction(()=>window.sent.length===1)
 await mode.selectOption('16384');await draft.fill('second');await draft.press('Enter')
 await click('Cancel');await p.waitForFunction(()=>document.querySelector('.composer textarea').value==='second')
 assert.deepEqual(await p.evaluate(()=>window.sent),['first'])
 await draft.press('Enter');await click('Approve once')
 await p.waitForFunction(()=>window.sent.length===2)
 assert.deepEqual(await p.evaluate(()=>window.sent),['first','second'])
 await click('Conversation options');await click('Delete conversation');await click('Cancel')
 assert.equal(await p.evaluate(()=>window.deleted),undefined)
 await click('Conversation options');await click('Delete conversation');await click('Delete permanently')
 assert.equal(await p.evaluate(()=>window.deleted),12)
 await click('Release ⌄')
 assert.equal(await p.locator('.topicRow').count(),2)
 await click('Delete Old');await click('Cancel');assert.equal(await p.evaluate(()=>window.other),undefined)
 await click('Delete Old');await click('Delete permanently')
 assert.equal(await p.evaluate(()=>window.other),14)
 await p.getByRole('button',{name:'Delete Release'}).waitFor()
 }finally{await b.close()}
})
