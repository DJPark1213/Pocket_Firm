# milestone1 · Windows office review

Awaiting owner visual review. Pool icon revision, build 0.1.0 at 095159a2548c11736c322432de35d4f71bd79ba7. The original build at c136f11 remains available as PocketFirm-milestone1.exe. The updated executable embeds ten icon sizes and shows Pool in the office header. Approximately seven minutes elapsed from initial Cargo project creation to comparison capture, excluding setup and review. No model calls or paid tests. Accepted milestones remain 0/5 for MVP and 0/11 overall.

Open the local [comparison](../test-results/review.html) and toggle full width to judge labels, paths and sidebar placement. The [Windows development build](../test-results/PocketFirm-milestone1-Pool.exe) opens an empty company on first use. Use the footer to add a department and employee. Click a sign to enter, return to the lobby and click a walking employee. Close the sidebar to resume movement. Switch languages and reopen the app.

## Verification

- TypeScript, Vite build, Rust tests and Clippy passed. The Windows test used a separate SQLite company and real WebView2 interactions. No owner records were imported.
- AC006 passed. Eight departments and 19 profiles reproduced the reference population. Adding 민지 raised Product to five with four visible in the lobby. The fifth profile opened from the roster. All 20 profiles, appearance, seats, department links, Korean language and company name survived restart. Duplicate department rejection and overflow navigation passed.
- AC078 navigation passed. Selecting Mia paused her animation and closing the sidebar resumed it. See [selection](../test-results/selected.png) and [Korean after restart](../test-results/korean.png). Owner judgment of visual quality remains open. Creation controls replace the reference chat composer. Movement stays near desks. Profile editing, removal, AI work and installation are outside this build.

## Local evidence and reproduction

Evidence stays outside Git. At 1440 × 900 with default zoom, the comparison pairs the lobby and first department with PocketFirm-Office-Reference.html. Reference SHA-256 is 9b47b8269a2d5426c7f2e8ae17a32e9eae2edc77b345893116df5a4b28026712. Executable SHA-256 is 1F14113E2331F5EACF033788B2B758061EC471990AD70AF893AD70FEC24ADE40.

Under test-results, company-Cr4ADi/before.json and after.json both hash to 1FAAFEFCF954A88E57E72377235670430C26497A93B199231759BFDCA1D55C9B. Interaction recordings are trace-1798507870724.zip and trace-1798507872717.zip. Open either with npx.cmd playwright show-trace followed by its path. Preserve this folder before rerunning since screenshots are replaced.

On Windows with Node 22, Rust 1.95 MSVC, Visual Studio C++ tools and WebView2, run from the repository root. Omit Chromium installation and OFFICE_REFERENCE for application-only checks.

```powershell
npm.cmd ci
npm.cmd run build
cargo test --locked --manifest-path src-tauri/Cargo.toml
cargo build --locked --manifest-path src-tauri/Cargo.toml --features custom-protocol
npx.cmd playwright install chromium
$env:OFFICE_REFERENCE = "$HOME\Downloads\PocketFirm-Office-Reference.html"
npm.cmd test
```

For recovery, close the app and preserve the entire %LOCALAPPDATA%\com.pocketfirm.office directory before restoring a known backup. Reopen the saved executable. The planning baseline 051f175 had no runnable office.

## Isometric overview · first visual checkpoint

The approved local firm.html has SHA-256 4929307f74e5b00a2fa7916da39dd05b420f1eb6a22016f402453a9ad0908a4c. Set FIRM_REFERENCE to its path for the native office test. Compare test-results/overview-review.html at 1440 × 900. The reference uses a sample company. The native test creates an isolated company and checks the executive pair, personal appearance persistence, Away indicator, floor navigation, employee selection, localization and restart.

SQLite layout version 1 adds independent team placement and executive appearances. Existing databases get a pre-migration SQLite backup alongside office.db. Five default team spaces fit each floor. Editable footprints, furniture persistence, overview walking, expanded interiors and the final application shell remain subsequent work. This checkpoint leaves milestone1 open for owner review.

## milestone1.3 · Office planner

Open Plan office from the overview. Rooms and Floors operate on a draft. Done returns to room selection and Apply commits the entire draft. Reset restores the saved layout and Cancel exits without saving. Hover over the drawing controls for mouse instructions. Floor one holds the executive pair and cannot be deleted. Removing a physical space preserves the department and roster. Select an unplaced team under Rooms on the destination floor to draw its new space.

SQLite schema version 2 stores a revisioned floor plan with tile ownership and furniture orientation. Before the first custom plan is applied, the original quick-create flow still provides preset space. Afterwards New department opens the drawing tools. The planner validates reachability and desk fit, and storage checks room connectivity, station counts, floor access and revision consistency.

Native tests exercise drag painting, minimum size, reclaiming tiles, meeting room reset, floor creation and removal, station moves, rotation, removal, undo, cancel, apply and restart. The isolated test screenshot is test-results/planner.png.

## milestone1.4 · Employee movement

In the company overview, hover over a walking employee to hold the target still. Select them and move the pointer away. Their position should stay fixed until the inspector closes, while other employees can walk. The executive pair remains seated. The planner stays static and the overview honors reduced motion.

The animation uses desk routes through the room door to the adjacent corridor and back. Up to three employees walk simultaneously on the visible floor. A paused walker keeps their route reserved. This is local visual activity only. Department interiors still use the earlier short idle animation pending milestone1.5.

The native test creates an isolated company of 16 departments and 55 employees over four floors. See test-results/walking.png and test-results/motion-scale.png. The motion unit test checks shared routes, waiting order, return to seat and the concurrency limit.

## milestone1.5 · Department interiors

Enter a department using its sign or Organization. The interior has four work areas on a single plane, a meeting room, a bulletin board, a lounge and themed storage. The team meter shows occupancy out of 32. Existing larger teams retain their entire roster, with the first 32 represented on the floor. Additional hires are blocked at capacity.

Select Meetings or the meeting room sign, enter a topic and seat one to eight team members. Their meeting status and reserved seats persist until End meeting. Meetings are local seating sessions and do not invoke AI. Board stores informal notes separately from tasks. An owner may select a team member as the displayed author. Notes and meetings are scoped to a department and persist in SQLite schema version 3.

The isolated native review captures Marketing (1), Design (8), Research (16) and Engineering (32) as test-results/team-1.png, team-8.png, team-16.png and team-32.png. Also inspect team-meeting.png and team-board.png. Check the eight-person attendance limit, persisted session and bilingual memo after restart, returning attendees to desks and removing the memo.

## milestone1.6 · Owner desk and conversations

Open Owner desk beside the bell. Now summarizes the local company and recent conversations. People groups employees by department. Rulebook and Security show the planned sections and mark unavailable controls. Work and Profile use employee records. Chat, the recipient selector and recent conversations open the same threads. The menu also provides Organization, Operations, Database, Resources, Review and conversation history. Settings groups General, Systems and Data.

Choose a person, department, company, assistant or shared room. Enter saves locally and Shift+Enter inserts a line break. Unsubmitted drafts stay in memory by recipient for the session. Stored messages are never automatically sent. Each message accepts 8,000 characters and up to eight files totaling 10 MiB. Voice records up to two minutes per clip. Select a material to load it, then download it or play a voice note. SQLite schema 4 stores copied files as blobs in the same transaction as the message. Chat history loads in groups of 50. The local database and its backups can contain message and file contents.

The isolated native test checks recipient isolation, drafts, Korean text, attachment contents, voice capture and playback after restart using a simulated input device. Review test-results/owner.png and test-results/conversation.png. Physical microphone permission and hardware remain a manual device check. The model runtime, live delivery, spending telemetry and governance enforcement are outside milestone1.
