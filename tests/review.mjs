import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
const root = resolve("test-results");
const hash = (content) => createHash("sha256").update(content).digest("hex");
const exe = hash(await readFile("src-tauri/target/debug/pocket-firm.exe"));
const perf = JSON.parse(await readFile(join(root, "performance.json"), "utf8"));
const views = [
  [
    "Company",
    "approved",
    "native-overview",
    "Both views show five operating departments, 47 employees and the two executive characters. The Windows build counts the CEO and assistant separately and only displays activity backed by local records.",
  ],
  [
    "Engineering",
    "approved-team",
    "native-team",
    "Sixteen employees share one department. Check clearances around desks and compare the placement of the meeting room and bulletin board signs.",
  ],
  [
    "Capacity",
    "team-1",
    "team-32",
    "Marketing with one employee and Engineering with 32. The room stays continuous as desks fill up.",
    "Marketing · 1",
    "Engineering · 32",
  ],
  [
    "Employees",
    "employee-profile",
    "styles2",
    "Choose a department role or a custom title when editing. Firing requires confirmation. Former employees retain read-only conversation history.",
    "Employee profile",
    "Character picker",
  ],
  [
    "Planning",
    "planner",
    "motion-scale",
    "Review the planning controls and the first floor of a separate 55-person company across four floors.",
    "Plan office",
    "Four-floor test",
  ],
  [
    "Meetings",
    "team-meeting",
    "team-board",
    "Eight participants can take seats. Meetings and informal notes persist locally. No AI conversations are generated.",
    "Meeting room",
    "Bulletin board",
  ],
  [
    "Messages",
    "owner",
    "conversation",
    "Messages, files and voice notes stay on this device. Voice was tested with simulated input.",
    "Owner desk",
    "Employee conversation",
  ],
  [
    "Languages",
    "walking",
    "compact-ko",
    "Check whether names, controls and the composer remain readable. The compact view is 900 × 640. Company data keeps its original language.",
    "English · employee selected",
    "Korean · compact",
  ],
  [
    "Original office",
    "reference-lobby",
    "lobby",
    "Earlier office reference and the Windows test with eight departments and 19 employees. The Windows overview shows one floor at a time.",
    "Original HTML",
    "Windows",
  ],
  [
    "Original room",
    "reference-floor",
    "floor",
    "The original front-facing room and the approved change to isometric interiors.",
    "Original HTML",
    "Windows",
  ],
];
const panels = await Promise.all(
  views.map(
    async (
      [name, left, right, copy, a = "Approved HTML", b = "Windows build"],
      i,
    ) => {
      const images = await Promise.all(
        [left, right].map(
          async (id, j) =>
            "<figure><figcaption>" +
            (j ? b : a) +
            '</figcaption><img alt="' +
            id +
            '" src="data:image/png;base64,' +
            (await readFile(join(root, id + ".png"))).toString("base64") +
            '"></figure>',
        ),
      );
      return (
        "<section " +
        (i ? "hidden" : "") +
        "><p>" +
        copy +
        '</p><div class="pair">' +
        images.join("") +
        "</div></section>"
      );
    },
  ),
);
const rows = Object.entries(perf)
  .map(
    ([view, p]) =>
      "<tr><td>" +
      view +
      "</td><td>" +
      p.CpuPercent +
      "%</td><td>" +
      p.PrivateMiB +
      " MiB</td><td>" +
      p.BusiestGpuEnginePercent.join(" · ") +
      "%</td></tr>",
  )
  .join("");
const html =
  '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><title>Pocket Firm · milestone1 review</title><style>body{background:#20192d;color:#fff0d6;margin:2%;font:15px/1.45 system-ui}header,nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap}h1{margin:0 auto 0 0;font-size:23px}small{color:#ffc475}nav{margin:20px 0 0}button{border:1px solid #665575;background:#392944;color:inherit;font:inherit;padding:7px 12px;border-radius:8px;cursor:pointer}button:hover,button.on{background:#ffca81;color:#26182e}.pair{display:grid;grid-template-columns:1fr 1fr;gap:16px}.wide .pair{display:block}figure{margin:0;min-width:0}figcaption{padding:9px 0;color:#ffd089}img{width:100%;cursor:zoom-in;border:1px solid #5d496b;box-sizing:border-box}.wide img{cursor:zoom-out}p,details{color:#ded1e8}details{margin-top:20px}td,th{padding:6px 18px;text-align:left}code{overflow-wrap:anywhere}summary{cursor:pointer} @media(max-width:850px){.pair{display:block}}</style><header><h1>Pocket Firm　<small>milestone1</small></h1><span>Visual review pending</span><button id="zoom">Toggle full width</button></header><nav>' +
  views
    .map(
      ([name], i) =>
        '<button class="' + (i ? "" : "on") + '">' + name + "</button>",
    )
    .join("") +
  "</nav>" +
  panels.join("") +
  "<details><summary>Test conditions and performance</summary><p>Isolated fixtures · 1440 × 900 unless marked · no owner data. Samples from the preceding Windows build (B347CECFF8FC) include the app and WebView2 processes, normalized to " +
  perf.overview.LogicalProcessors +
  " logical processors. Memory is private committed memory at the end of each sample. GPU columns show the busiest individual engine counter each second. These short samples are observations, not limits.</p><table><tr><th>View</th><th>CPU</th><th>Private memory</th><th>GPU samples</th></tr>" +
  rows +
  "</table><p>Executable SHA-256　<code>" +
  exe +
  '</code></p></details><script>document.querySelectorAll("nav button").forEach((button,i)=>button.onclick=()=>{document.querySelectorAll("section").forEach((s,j)=>s.hidden=i!==j);document.querySelectorAll("nav button").forEach((b,j)=>b.classList.toggle("on",i===j))});document.querySelectorAll("img,#zoom").forEach(el=>el.onclick=()=>document.body.classList.toggle("wide"))</script>';
await writeFile(join(root, "milestone1-review.html"), html);
