# Code0 VS Code Tasks Checklist

Frigga Cloud evaluates **how you use Code0** (15% of the rubric) and **your independent understanding of the codebase** (5%). Open this folder in VS Code with the **Code0 extension** (`frigga.code0`) installed and complete 3–5 of the tasks below yourself. Make one clean Git commit per task and document your real observations in `README.md`.

---

## Task 1: Add Optimistic Concurrency Check on Environment Updates (Backend + Frontend)
- **Problem:** Currently, if two tabs edit `production` at the same time, the second save silently overwrites the first.
- **What to do with Code0:**
  1. Use Code0 to inspect `server/src/services/configService.js`, `server/src/validators/schemas.js`, and `client/src/components/MatrixTab.jsx`.
  2. Add an optional `expectedVersion` integer field to `PUT /api/v1/projects/:projectId/environments/:env`.
  3. If `expectedVersion` is provided and does not match `envConfig.currentVersion`, throw a `409 Conflict` `AppError` (`VERSION_CONFLICT`).
  4. Pass the current environment version from `MatrixTab.jsx` when saving and display the conflict message if stale.
- **How to independently verify:** Add a test case in `server/tests/integration.test.js` that submits a stale `expectedVersion` and asserts `409`, and verify manually using two browser tabs.

## Task 2: Add an Environment-to-Environment Diff View (Backend + Frontend)
- **Problem:** Engineers often want to compare `staging` directly against `production` key by key before promoting a release.
- **What to do with Code0:**
  1. Use Code0 to inspect `server/src/services/driftEngine.js` and `client/src/components/DriftReportTab.jsx`.
  2. Add a pure helper `compareEnvironments(baseEntries, targetEntries, secretKeys, revealSecrets)` returning keys that are `onlyInBase`, `onlyInTarget`, `different`, and `identical`.
  3. Expose `GET /api/v1/projects/:projectId/compare?base=staging&target=production` and render a compact selector + diff table inside `DriftReportTab.jsx`.
- **How to independently verify:** Write unit tests for `compareEnvironments` in `server/tests/driftEngine.test.js` covering secrets masking, missing keys, and identical values.

## Task 3: Add "Download `.env` File" + Quick Copy Key Button (Frontend)
- **Problem:** Right now Export only lets you copy text; engineers also want a direct `.env` file download and a one-click copy button per non-secret cell in the matrix.
- **What to do with Code0:**
  1. Use Code0 to trace `RevisionsTab.jsx` and `MatrixTab.jsx`.
  2. Add a "Download File" button next to "Copy" in `RevisionsTab.jsx` using a `Blob` with filename `res.filename` (e.g. `billing-api.production.env`).
  3. Add a subtle copy button on hover for non-masked cells in `MatrixTab.jsx`.
- **How to independently verify:** Download both redacted and unredacted `.env` files, open them in a text editor, and verify secret redaction works accurately.

## Task 4: Expand Negative & Edge-Case Tests (Testing & Debugging)
- **Problem:** Edge cases like duplicate schema keys, invalid MongoDB ObjectIds (`CastError`), and `.env` values containing `=` or escaped quotes need explicit regression tests.
- **What to do with Code0:**
  1. Use Code0 to review `server/tests/api.test.js`, `server/tests/envParser.test.js`, and `server/src/middlewares/errorHandler.js`.
  2. Add test cases for:
     - Duplicate keys submitted to `PUT /api/v1/projects/:projectId/schema` -> `400 VALIDATION_ERROR`.
     - Escaped quotes and multiline `\n` inside double-quoted `.env` strings in `envParser.test.js`.
     - Invalid ObjectId in `GET /api/v1/projects/not-an-id` -> `400 INVALID_ID`.
- **How to independently verify:** Run `npm test` and confirm every new assertion fails when you intentionally break the rule and passes once restored.
