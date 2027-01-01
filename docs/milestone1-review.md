# milestone1 · Windows acceptance review

**Accepted and closed by the owner on 2026-12-29.** The owner approved the visual direction and local behavior at commit `ecf5394`. The next checkpoint is milestone2. This approval does not authorize external actions or additional spending.

The closing Windows build has SHA-256 `4DBD2AEFE6B695826E77743762E4CB3D1D08DA7B35D34B0D8CAB313A8806CC61`. Employee Chat and the shared composer keep independent drafts. Both support voice clips and a material review dialog. The focused chat test passed. An earlier run had a failure in the populated department view. The department, meeting and notes check passed on rerun. The cause of the earlier failure remains unconfirmed. These were targeted checks on the closing build.

**Earlier comparison evidence** — Open the [ten-view comparison](../test-results/milestone1-review.html) and select Company and Engineering first. Click an image to expand it. The report embeds isolated test screenshots and stays outside Git. The [Windows development build](../src-tauri/target/debug/pocket-firm.exe) opens the local company.

## milestone1.7 · Final verification

- AC006 passed. The fifth employee appears in the full roster and department count while four named representatives remain visible in the overview. Appearance, seating, department membership and the language selection survived restart.
- AC078 navigation passed in English and Korean. The owner accepted the visual direction. Review layout legibility, office movement, sidebar placement and chat discoverability. The comparison covers both reference generations at 1440 × 900 with default zoom. The matched study uses 47 employees and two executive characters. The original grid comparison uses eight departments and 19 employees. No sample activity was imported into the live company.
- Earlier verification recorded seven passing Rust tests and sixteen passing Node tests. The Windows suite blocks and checks for external web requests during tested flows. No model calls were needed. It exercises invalid and stale floor plan rejection, rollback, restart, the 55-employee fixture, 32-person capacity, meetings, notes, attachment bytes, conversation isolation and simulated microphone playback. Physical microphone permission and recording remain a device check. The app has no live AI execution or message delivery in this milestone.
- Checked both languages at 900 × 640, 1280 × 720 and 1920 × 1080 in addition to the review viewport. A rack partially obscured a seated engineer. The renderer now checks projected clearance for tall props and adjusts signs around seated employees. Custom layouts still need visual judgment.
- A separate private SQLite snapshot opened twice with the roster and employee inspector. Its database hash stayed identical. No screenshots or traces were taken of that copy. The temporary database was removed.

## Performance sample

Windows debug build B347CECFF8FC, sampled immediately before the compatibility adjustment for previously edited floors. 32 logical processors, seven app and WebView2 processes, trace recording disabled. Each view was sampled for about 6.7 seconds without user interaction. CPU is normalized to total logical processors. Memory is end-of-sample private committed memory. GPU is the highest individual process engine counter among five readings. These short samples do not establish a peak, a leak or a hardware requirement.

| View | CPU | Private memory | Highest GPU reading |
| --- | ---: | ---: | ---: |
| Overview | 0.07% | 289.3 MiB | 2% |
| Engineering | 0.04% | 328.2 MiB | 2% |
| Planner | 0.00% rounded | 371.3 MiB | 0% |

## Evidence and reproduction

- Earlier verification executable SHA-256 8D738A10C67A69843F84EB6252489E45900F8649E77417835A4373FB5D4E04B5.
- Original HTML SHA-256 9b47b8269a2d5426c7f2e8ae17a32e9eae2edc77b345893116df5a4b28026712. The isometric reference fingerprint is recorded below.
- Both test-results/company-afHH4X/before.json and after.json have SHA-256 416EB42291EE6AF7A621C4ECF2FB847A2469CE7DEA8B41018178355D1C7208F8. Native interaction traces are stored under test-results as trace-*.zip. Open them locally with the Playwright trace viewer.
- Build on Windows with the locked dependencies, WebView2, MSVC and Playwright Chromium. Close the development executable before rebuilding. The optional profiler uses Windows GPU performance counters. Preserve the current report before regenerating.

~~~powershell
npm.cmd ci
npm.cmd run build
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --locked --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --locked --manifest-path src-tauri/Cargo.toml
cargo build --locked --manifest-path src-tauri/Cargo.toml --features custom-protocol
$env:OFFICE_REFERENCE = "$HOME/Downloads/PocketFirm-Office-Reference.html"
$env:FIRM_REFERENCE = "test-results/firm.html"
$env:PF_PROFILE = "1"
npm.cmd test
node tests/review.mjs
~~~


## Isometric overview · first visual checkpoint

The approved local firm.html has SHA-256 4929307f74e5b00a2fa7916da39dd05b420f1eb6a22016f402453a9ad0908a4c. Set FIRM_REFERENCE to its path for the native office test. Compare test-results/overview-review.html at 1440 × 900. The reference uses a sample company. The native test creates an isolated company and checks the executive pair, personal appearance persistence, Away indicator, floor navigation, employee selection, localization and restart.

SQLite layout version 1 adds independent team placement and executive appearances. Existing databases get a pre-migration SQLite backup alongside office.db. Five default team spaces fit each floor. Editable footprints, furniture persistence, overview walking, expanded interiors and the final application shell remain subsequent work. This checkpoint leaves milestone1 open for owner review.

## milestone1.3 · Office planner

Open Plan office from the overview. Rooms and Floors operate on a draft. Done or a double-click with either mouse button confirms a room inside the draft. Click another room or select a furnishing to switch directly. Apply commits the entire draft. While drawing, Reset restores the plan from the start of that room edit. Outside a room edit, Reset restores the saved layout. Cancel exits without saving. Hover over the drawing controls for mouse instructions. Floor one holds the executive pair and cannot be deleted. Removing a physical space preserves the department and roster. Select an unplaced team under Rooms on the destination floor to draw its new space.

SQLite schema version 2 stores a revisioned floor plan with tile ownership and furniture orientation. Before the first custom plan is applied, the original quick-create flow still provides preset space. Afterwards New department opens the drawing tools. The planner validates reachability and desk fit, and storage checks room connectivity, station counts, floor access and revision consistency.

Native tests exercise drag painting, minimum size, reclaiming tiles, meeting room reset, floor creation and removal, station moves, rotation, removal, undo, cancel, apply and restart. The isolated test screenshot is test-results/planner.png.

## milestone1.4 · Employee movement

In the company overview, hover over a walking employee to hold the target still. Select them and move the pointer away. Their position should stay fixed until the inspector closes, while other employees can walk. The executive pair remains seated. The planner stays static and the overview honors reduced motion.

The animation uses desk routes through the room door to the adjacent corridor and back. Up to three employees walk simultaneously on the visible floor. A paused walker keeps their route reserved. This is local visual activity only. Department interiors are covered in milestone1.5.

The native test creates an isolated company of 16 departments and 55 employees over four floors. See test-results/walking.png and test-results/motion-scale.png. The motion unit test checks shared routes, waiting order, return to seat and the concurrency limit.

## milestone1.5 · Department interiors

Enter a department using its sign or Organization. The interior has four work areas on a single plane, a meeting room, a bulletin board, a lounge and themed storage. The team meter shows occupancy out of 32. Existing larger teams retain their entire roster, with the first 32 represented on the floor. Additional hires are blocked at capacity.

Select Meetings or the meeting room sign, enter a topic and seat one to eight team members. Their meeting status and reserved seats persist until End meeting. Meetings are local seating sessions and do not invoke AI. Board stores informal notes separately from tasks. An owner may select a team member as the displayed author. Notes and meetings are scoped to a department and persist in SQLite schema version 3.

The isolated native review captures Marketing (1), Design (8), Research (16) and Engineering (32) as test-results/team-1.png, team-8.png, team-16.png and team-32.png. Also inspect team-meeting.png and team-board.png. Check the eight-person attendance limit, persisted session and bilingual memo after restart, returning attendees to desks and removing the memo.

## milestone1.6 · Owner desk and conversations

Open Owner desk beside the bell. Now summarizes the local company and recent conversations. People groups employees by department. Rulebook and Security show the planned sections and mark unavailable controls. Work and Profile use employee records. Chat, the recipient selector and recent conversations open the same threads. The menu also provides Organization, Operations, Database, Resources, Review and conversation history. Settings groups General, Systems and Data.

Choose a person, department, company, assistant or shared room. Enter saves locally and Shift+Enter inserts a line break. Unsubmitted drafts stay in memory by recipient for the session. Stored messages are never automatically sent. Each message accepts 8,000 characters and up to eight files totaling 10 MiB. Voice records up to two minutes per clip. Select a material to load it, then download it or play a voice note. SQLite schema 4 stores copied files as blobs in the same transaction as the message. Chat history loads in groups of 50. The local database and its backups can contain message and file contents.

The isolated native test checks recipient isolation, drafts, Korean text, attachment contents, voice capture and playback after restart using a simulated input device. Review test-results/owner.png and test-results/conversation.png. Physical microphone permission and hardware remain a manual device check. The model runtime, live delivery, spending telemetry and governance enforcement are outside milestone1.

## Accepted milestone1 behavior and review checklist

- A new company starts with Engineering, Marketing & Growth, Research, Design and Finance. The default first floor uses the saved arrangement with Finance above Design, Research next to Engineering and Marketing on the right. Executive seats target three planner tiles below the maximum reachable separation, keeping two tiles between them where possible. Empty floor clears rooms and decor in the draft while preserving the roster, required stations and first-floor executive suite.
- Search by room name and sort by name, tile count or staffing. Token usage remains unrecorded in the offline build. Departments, meeting rooms and creative rooms need two accessible entrances on different sides. Their centers must be at least √2.5 tiles apart to keep them away from the same corner. The solver prefers cutaway sides and checks both routes. Desk counts depend on room size and staffing, while up to four employees appear per department on the overview.
- Department presets have one name field in the current language. Built-in translations follow the language switch. Custom names are kept as entered.
- Use the checkmark to finish placing an item within the draft. Apply saves the whole plan. Try dragging a furnishing and moving each station. Check that the original tile clears, rotation stays intact and blocked moves leave the draft unchanged. Start a new department and erase its first tile. Existing rooms still retain at least four tiles.
- Compare all 60 appearances across three pages in the executive and employee pickers. Check the sofa backrest in front of the glass. Zoom from 75% to 200%. Drag with the left or middle button to pan. Plan Office reserves left drag for editing. The target button recenters at current zoom and the percentage resets to 100%. Hide labels and hover over rooms and staff.
- Check the shared conference table, creative workbench and boards. Rotate a bench beside a wall and verify that only directions facing an adjacent wall are skipped. Verify chairs face their desks and fade only while occupied. Check the executive desks, rug, couch, sideboard and bookcase at normal window size.
- SQLite schema 8 preserves former employee identities outside the active roster. The migration keeps existing IDs and takes a backup before updating an existing office. Earlier build measurements apply to their recorded builds.

- Reopen the department sidebar with the upper-right icon. Check that employee Chat preserves the Work, Profile and Chat tabs. Use the employee card icons to edit their name, role or appearance, or fire them after confirmation. The role list combines presets with titles used by the same department. Firing ends a solo meeting or removes that participant from a group. Former employees retain their memo attribution and read-only conversations. This milestone has no connected employee runtime or grants. Reviewed hierarchy transfers are scheduled for milestone5, with reserve and broader offboarding in milestone11.
- One tile on the Design boundary becomes a corridor to allow Research entrances on different sides. This compatibility adjustment applies only to earlier saved boundaries. Customized rooms need two eligible sides before applying another floor plan.
