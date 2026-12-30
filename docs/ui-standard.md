# Pocket Firm interface standard

Use the approved page layout and shared components before introducing a new pattern. Keep the office palette, typography, spacing, pixel art and language consistent. Use shared CSS variables for repeated measurements and colors. Use regular controls for forms and compact variants for dense tools. Keep the sidebar width stable across tabs.

## Layouts

- **Sidebar** — Use one title, a top-right close button and contextual tabs when needed. Omit repeated department labels, product branding and redundant breadcrumbs. Keep the planner open while editing until Apply or Cancel.
- **Create and edit** — Stack left-aligned labels above matching full-width controls. Keep Name, Role and AI model aligned. Put Cancel on the left and Save or the specific primary action on the right in one horizontal row in sidebars and dialogs. Use the shared formActions layout with an 8px gap and 44px minimum height. Cancel discards unsaved edits without submitting and returns to the previous context.
- **Action placement** — Place the action row immediately after the content in normal scroll flow, even on long forms. No pinned action bar. Keep contextual item actions with their items. Persistent chat composers are separate from form actions.
- **Settings** — Keep tabs and gutters stable. Group related settings together. Use a card only for a meaningful group. Key entry keeps Cancel, Check & save and Save key together so online verification and offline storage remain distinct.
- **Management lists** — Place creation first. Add search and sorting when the list warrants them. Keep common actions visible and secondary actions contextual. Keep affected employees inside the same expandable alert.
- **Feedback** — Show input errors beside the field and unresolved conditions in place until resolved. Use temporary feedback for completed actions and confirmation for consequential changes. Prevent duplicate submissions. Never hide a critical warning in a tooltip.
- **New layouts** — Agree on the structure of genuinely new page types and add them here before reusing them.

## Tooltips

Mount one Tooltip at the application root. Provide localized plain text with data-tip, preserving accessible labels for icons. Use the plum panel with a gold edge, small sparkle, cream text and pointer. Delay hover by 320ms, show on keyboard focus, keep within the viewport and dismiss on Escape, exit, scroll or activation. Use concise explanations. Avoid duplicate native title bubbles.

## Office

Place furniture as functional groups. Seat one person per place setting along both long sides of meeting and creative tables. Keep short ends clear. Face chairs inward and preserve walking access, doors and clearance. Fit a shorter accessible table when necessary. Face desks and fixtures consistently and keep seating from facing an immediately adjacent wall.

## Review

Inspect changed layouts manually at relevant sizes and in supported languages. Check overflow, spacing, button order, tab alignment, scrolling, keyboard focus and relevant states. Check room orientation, density, occlusion and access for office changes. Run only focused functional tests. No automated screenshot comparison or mandatory survey of unrelated pages. Record unverified cases explicitly. Accidental deviations block acceptance. Document intentional exceptions and their rationale for review.
