# Simulated features in the frontend

There are none. The backend simulates what does not exist yet (Pix and identity checks, see `testMode` in
`GET /api/v1/public/platform-info`), so the frontend does not mock backend responses.
If anything has to be simulated here, mark it in the code with `// MOCK-KIMPIX: <reason>` and list it below.
Before production, search for `MOCK-KIMPIX` and remove everything.

The responses in `*.test.ts(x)` files are test doubles (MSW). They never reach the browser.
