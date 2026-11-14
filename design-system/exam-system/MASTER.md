# Exam System — Design system

## Sources and decisions

Visual authority: [Canva Exam System](https://canva.link/p1yhzh65rd42fan), 19 screens at 1366 × 768. Local thumbnails were available during implementation. UX authority: [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill), installed at `.agents/skills/ui-ux-pro-max`.

The skill's `education exam dashboard --design-system` search returned Minimalism & Swiss Style, teal/amber and Fira typography. Adopt its restrained surfaces and interaction checklist; override the palette, typography and marketing-page pattern with the Canva dashboard specification below. The React `form` search concerns Actions, which this existing Ant Design application does not use; preserve the current form submission flow.

## Tokens

| Role | Value |
| --- | --- |
| Primary / hover / soft | `#2269EB` / `#1A56CC` / `#EEF4FF` |
| Sidebar gradient | `#0B1C38` → `#0F254A` → `#0A1830` |
| Canvas / surface / border | `#F5F7FB` / `#FFFFFF` / `#E2E8F0` |
| Text / secondary / muted | `#10223D` / `#4A5D79` / `#64748B` |
| Success / warning / danger / purple | `#16A34A` / `#D97706` / `#DC2626` / `#7C3AED` |
| Control / card / pill radius | 10px / 14px / 999px |
| Spacing scale | 4, 8, 12, 16, 24, 32px |
| Typeface | Be Vietnam Pro, weights 400/500/600/700 |
| Table / form text | 14px / 16px on mobile |

CSS tokens live in `frontend/src/styles/tokens.css`; Ant Design mappings live in `frontend/src/theme/antdTheme.js`. Update both when changing a shared color. Status pills use darker foregrounds on soft backgrounds for contrast.

## Layout and interactions

- One navy sidebar for all roles; routes and permissions come from the existing application. Header contains breadcrumb and user dropdown. Do not show fabricated notification counts or a fixed academic term.
- Use a 232px sidebar, white cards, subtle borders, colored icon tiles, clear section headings and one primary action per work area. Preserve useful existing tables, filters and dialogs.
- Desktop reference is 1366 × 768. Below 1024px use sidebar drawer. At mobile widths stack columns; wide tables scroll inside their own containers. Panels fill the available mobile width.
- Decorative laptop/books illustrations are local SVG assets, avoiding a dependency on unavailable Canva exports.
- Use visible labels, nearby validation, keyboard access, a skip link, focus indicators, semantic status text, touch targets of 44px for mobile actions, and reduced-motion support. Keep contrast at least 4.5:1 for ordinary text.
- Render real API data and honest empty/error/loading states. Keep all existing URL, authentication, exam timing, grading, synchronization and sanitized math rendering contracts.

## Verification

Run frontend lint/build, then inspect representative routes for each role at 1366, 1024 and 390px. Verify dialog/drawer/filter behavior and question palette keyboard labels. Read `pages/exam-room.md` before editing the exam room. See `VERIFICATION.md` for executed checks and limits.
