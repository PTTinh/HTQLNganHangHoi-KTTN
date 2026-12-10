# Repository guidance

## Project overview

This is a Vietnamese question-bank and online examination system with admin, teacher, and student roles.

- `backend/`: Laravel 12 REST API, PHP 8.2+, Eloquent, MySQL, Sanctum bearer-token authentication.
- `frontend/`: React 19 JavaScript application, Vite 8, Ant Design, React Router, Zustand, Axios, Recharts, CodeMirror 6 (`@uiw/react-codemirror`), KaTeX, DOMPurify, and `docx-preview`.
- `docs/t_i_li_u_thi_t_k_h_th_ng_thi_tr_c_nghi_m.md` and `docs/tai_lieu_thiet_ke_he_thong_cap_nhat.md`: baseline and updated system design documents. `docs/bao_cao_du_an_ra_soat_2026_12_07.md` records the December 7 review, `docs/bao_cao_du_an_ra_soat_2026_11_06.md` records the November review, and `docs/HUONG_DAN_DEPLOY_CPANEL_CICD.md` covers cPanel + GitHub Actions deployment. Consult them for domain context; check the implementation before assuming a feature or contract exists.
- The READMEs inside both applications are framework templates rather than project setup guides.
- `docs/nang_cap_thi_duoi_100_nguoi_2026_12_11.md` documents heartbeat, single-writer sessions, proctor decisions, deferred close grading, optional AI review, and the 25/50/99-user staging rehearsal. `docs/bao_cao_nang_cap_2026_12_11.md` records verification of that upgrade; hosting load acceptance remains separate.

## Code map

- API endpoints: `backend/routes/api.php`; middleware aliases: `backend/bootstrap/app.php`.
- Controllers: `backend/app/Http/Controllers/Api/{Admin,Teacher,Student}/`, `AuthController.php`, and `AccountSecurityController.php`.
- Domain entities and values: `backend/app/Models/` (including `ExamQuestionSnapshot`) and `backend/app/Enums/`.
- Exam lifecycle & account mail: `AttemptService`, `GradingService`, `GradebookService`, `MatrixGeneratorService`, `StatisticsService`, and `AccountEmailService` in `backend/app/Services/`.
- Attempt write sessions: `AttemptSessionService`; proctor audit: `ProctorEvent`; optional teacher AI: `AiQuestionReviewService`, `ReviewQuestionWithAi`, and `config/ai_review.php` (disabled by default). `exams:prepare-rehearsal` requires staging and a dedicated `*_loadtest` database; load driver: `scripts/loadtest/exam-rehearsal.mjs`.
- Word/PDF extraction and question parsing: `DocxExtractor`, `PdfExtractor`, `OmmlToLatexConverter`, and `QuestionTextParser` in `backend/app/Services/DocumentParser/`.
- Schema and seed data: `backend/database/migrations/` and `backend/database/seeders/`.
- Scheduled commands: `AutoSubmitExpiredAttempts.php` and `PrunePendingRegistrations.php` in `backend/app/Console/Commands/`, scheduled in `backend/routes/console.php`.
- Frontend routes: `frontend/src/router.jsx`; role checks: `frontend/src/components/RoleGuard.jsx`.
- Pages: `frontend/src/pages/{admin,teacher,student,auth}/`; shared layout: `frontend/src/layouts/AppLayout.jsx`; UI primitives and styling: `frontend/src/components/ui/`, `frontend/src/theme/antdTheme.js`, and `frontend/src/styles/`.
- Import review and two-way live editor: `frontend/src/components/import/{ExamReviewCard,ExamTextEditor}.jsx` and `frontend/src/utils/examTextParser.js`.
- Shared HTTP client: `frontend/src/api/client.js`; authentication state: `frontend/src/stores/authStore.js`.
- Sanitized HTML and formula rendering: `frontend/src/components/MathContent.jsx`.

## Development commands

Run commands from the indicated application directory. The workspace uses Windows PowerShell; use separate terminals for long-running processes.

Backend (`backend/`):

```text
composer install
composer run dev:api
php artisan serve --host=127.0.0.1 --port=8000
php artisan schedule:work
```

For a fresh installation, copy `.env.example` to `.env` only if `.env` does not exist, configure the local database, generate an application key, and run `php artisan migrate`. Preserve an existing environment and application key. Use `php artisan storage:link` when public uploaded assets need to be served.

Frontend (`frontend/`):

```text
npm ci
npm run dev
npm run lint
npm run build
```

Vite defaults to port 5173 and proxies `/api` and `/storage` to `http://127.0.0.1:8000`. Axios uses `/api` as its base URL. Laravel also has its own Vite/package configuration; the React application lives in `frontend/`. `composer run dev` starts Laravel's bundled development processes and does not start the separate React application.

## Verification

- For frontend changes, run `npm run lint` and `npm run build` in `frontend/`. Run `node --test tests/practiceExamText.test.js` in `frontend/` to check the practice editor parser.
- Run `node --test tests/*.test.js` in `frontend/` for all frontend utility regressions. From the repository root, `node --test scripts/loadtest/exam-rehearsal.test.mjs` checks the load driver against a local mock API; it does not measure hosting capacity.
- For backend changes, run relevant tests with `php artisan test --filter=TestClassName` in `backend/`; use `composer test` for the complete backend suite.
- `backend/phpunit.xml` configures MySQL at `127.0.0.1:3306` with the dedicated database `doan2_exam_test`. Feature tests use database migrations and can reset the configured database. Verify that testing resolves to the dedicated test database before running them; never point them at application data.
- Existing feature coverage includes authentication/RBAC, account email security, attempts, matrix exams, import parsing and confirmation, statistics, and system/security/business-rule regressions. Unit coverage includes question-text parsing, DOCX extraction, PDF extraction, and OMML-to-LaTeX conversion.
- For PHP formatting, use `vendor/bin/pint --dirty` from `backend/` only when its scope matches the task; in a dirty worktree, prefer passing the specific changed PHP files to Pint.
- Add focused regression coverage for behavioral changes to permissions, parsing, grading, and exam state. Report checks actually run and any unavailable prerequisites.

## Implementation conventions

- Follow neighboring code: PHP uses PSR-4 namespaces, four-space indentation, and Laravel conventions; frontend code uses function components, hooks, two-space indentation, and ES modules in `.js`/`.jsx` files.
- Keep user-facing text in Vietnamese and files encoded as UTF-8. PowerShell output can misrender Vietnamese; verify the encoding before treating displayed text as corrupted or rewriting files.
- Use existing enum values, Eloquent relationships, services, Axios client, and UI components before introducing parallel abstractions.
- Keep frontend API calls, request validation, response shapes, pagination, and route definitions consistent when changing an API contract.
- Enforce permissions and resource ownership on the server. Current teacher routes admit both teacher and admin roles; student routes admit students. Frontend guards are only navigation controls.
- Preserve server-authoritative attempt timing, stable question/option ordering on resume, answer synchronization, grading state transitions, and review-mode restrictions. Never expose correct answers to students before the configured review policy permits them.
- Preserve HTML sanitization when rendering imported question content and formulas.
- Use migrations for schema changes. Avoid database resets, destructive migrations, or seeding over existing data unless the task explicitly requires them.

## Workspace hygiene

- Inspect `git status` before editing and preserve unrelated local changes. Do not revert, reformat, or commit the user's work as part of an unrelated task.
- Do not print or commit `.env` contents, credentials, tokens, or uploaded private documents. Document configuration through placeholders or `.env.example` when needed.
- Keep changes focused. Do not edit generated dependencies, build output, caches, or logs. Update dependency manifests and lockfiles together when a dependency change is necessary.
