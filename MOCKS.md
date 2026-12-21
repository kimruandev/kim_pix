# Simulated features in the frontend

The backend simulates what does not exist yet (Pix and identity checks, see `testMode` in
`GET /api/v1/public/platform-info`), so the frontend does not mock backend responses.
Anything simulated here is marked in the code with `// MOCK-KIMPIX: <reason>` and listed below.
Before production, search for `MOCK-KIMPIX` and remove everything.

| What | Where | How to revert |
|---|---|---|
| Age confirmation (18+) in "Conta e segurança" and in the overview checklist. Saved only in the browser (localStorage). The backend only receives the `adult` declaration when the creator profile is activated. | `src/lib/age-confirmation.ts` | Create the endpoint in the backend (item BE-17 of `docs/Pendencias_backend.pdf`) and use it in that file; or delete the file, `src/components/account/age-confirmation.tsx` and the step in `src/app/painel/page.tsx`. |

The responses in `*.test.ts(x)` files are test doubles (MSW). They never reach the browser.
