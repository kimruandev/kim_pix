# KimPix Web

Frontend for the KimPix API (`docs/api/openapi.json`, v1): Pix donations with live alerts for streamers.

## Stack

- **Next.js 16** (App Router, Turbopack, React Compiler) + **React 19**
- **TypeScript 5.9**, strict
- **Tailwind CSS v4** (CSS-first `@theme`, no config file)
- **TanStack Query v5** for server state
- **React Hook Form + Zod 4** for forms and validation
- **Motion** (ex-Framer Motion) for animations, **lucide-react** icons, **sonner** toasts

## Running

```bash
npm install
cp .env.example .env.local      # set KIMPIX_API_URL to the backend (required)
npm run dev                     # http://localhost:3000
```

The app always talks to the real KimPix backend: there is no mock API. Every business rule (fees, limits,
codes, cooldowns) and every text on screen comes from the backend.

## Testing

Unit and component tests use **Vitest** (jsdom), **Testing Library** and **MSW**. Each test declares the API responses it needs at the network level; these stand-ins exist only inside the tests and never run in the app.

```bash
npm test               # run once
npm run test:watch     # watch mode
npm run test:coverage  # with coverage (HTML report in coverage/)
```

- Tests sit next to the code they test (`*.test.ts` / `*.test.tsx`).
- `src/test/server.ts` holds the MSW server and a `problem()` helper for Problem Details errors. Each test adds the handlers it needs with `server.use(...)`; any request without a handler fails the test.
- `src/test/render.tsx` renders components with a fresh TanStack Query client.
- GitHub Actions (`.github/workflows/frontend-tests.yml`) runs the type-check and the tests with coverage on every pull request.

## Deploying to Render

The repository has a [`render.yaml`](render.yaml) Blueprint. In Render: **New → Blueprint**, pick this repository and fill in
`KIMPIX_API_URL` with the backend's public URL (e.g. `https://kimpix-api.onrender.com`). Or create a **Web Service** by hand:

| Setting | Value |
|---|---|
| Runtime | Node (Node 20.9+, the Blueprint pins 22) |
| Build command | `npm ci && npm run build` |
| Start command | `npm start` |
| Environment | `KIMPIX_API_URL` (required: the build fails without it) |

`KIMPIX_API_URL` is read at build time, so **redeploy after changing it**.

The frontend proxies `/api/*`, `/oauth2/*` and `/login/oauth2/*` to the backend, so the browser only sees the frontend's
domain. The backend therefore needs no CORS, but it must:

1. Build e-mail links (`/confirmar-email?token=…`, `/redefinir-senha?token=…`) and `pageUrl` (`/doar/{slug}`) with the **frontend** URL.
2. Set the `SESSION` and `XSRF-TOKEN` cookies **without a `Domain` attribute**, `Secure`, and `XSRF-TOKEN` readable by JavaScript (not `HttpOnly`).
3. Use `server.forward-headers-strategy=framework`, so redirects and the OAuth callback use the frontend's host.
4. Return a **relative** `googleLoginUrl` (e.g. `/oauth2/authorization/google`) in `GET /api/v1/auth/providers`, and register
   `https://<frontend>/login/oauth2/code/google` as a redirect URI in Google Cloud Console. After login, redirect to the frontend URL.

Smoke test after a deploy: `https://<frontend>/api/v1/public/platform-info` must return the backend's JSON.

## How it talks to the API

- `next.config.ts` proxies `/api/*` to `KIMPIX_API_URL`, so the `SESSION` and `XSRF-TOKEN` cookies are first-party.
- `src/lib/api/client.ts`
  - Fetches `GET /api/v1/auth/csrf` before the first POST and sends `X-XSRF-TOKEN` (read from the cookie, which the server rotates on login).
  - Parses errors as RFC 9457 Problem Details into `ApiError` (`status`, `code`, `fieldErrors`).
  - On **403 `step-up-required`** it opens the "Confirme que é você" dialog (`StepUpProvider`), and after the code is verified **repeats the original request automatically**. Pages never deal with step-up.
- `src/lib/api/openapi.d.ts` is generated from `openapi.json`; `types.ts` gives the schemas shorter names; `endpoints.ts` has one function per operation; `queries.ts` has the TanStack Query hooks.
- To update the contract, replace `openapi.json` with the backend's `docs/api/openapi.json` and run `npm run gen:api`.
- Live alerts use Server-Sent Events through the Next proxy. Keep `compress: false` in `next.config.ts`: gzip would hold the events back.
- **Texts** come from `GET /public/texts`. Use `const t = useT()` and `t("some.key", { param })`, `t.rich` when the text has tags, and `t.code("PayoutStatus", status)` for the label of a code. In server components use `await getT()`. To change or add a text, do it in the backend, then run `npm run content`; a key that does not exist fails the type-check.
- **Form limits** come from `GET /public/form-rules` through `useFormRules()`. The backend validates everything again.
- `src/lib/texts/copy.json` is a downloaded copy of both, refreshed by every build. The site opens with it when the API is down and updates itself when the API answers. Never edit it by hand.
- When the backend answers `testMode: true`, a strip and the test tools appear. Anything simulated in the frontend is listed in [MOCKS.md](MOCKS.md).

## Routes

| Route | What |
|---|---|
| `/` | Landing page (hero, how it works, features, fee calculator from `/public/platform-info`, FAQ) |
| `/entrar`, `/entrar/verificacao` | Login (e-mail or Google), MFA step (app, e-mail or recovery code) |
| `/cadastro` | Sign-up |
| `/esqueci-senha`, `/redefinir-senha?token=` | Password reset |
| `/confirmar-email?token=` | E-mail confirmation |
| `/doar/[slug]` | Public donation page, with live alert preview; replaces old slugs with the canonical one |
| `/painel` | Dashboard overview |
| `/painel/ativar` | Become a creator (requirements checklist, CPF/CNPJ, slug availability, terms) |
| `/painel/pagina` | Bio, minimum donation, social links, change slug |
| `/painel/seguranca` | Display name, MFA (TOTP with QR + recovery codes, or e-mail), password |
| `/painel/regras` | Fees, hold, payout, minimums, voice, terms and creator FAQ |
| `/painel/alertas` | Live alert queue: pause, skip, replay, clear, mute voice |
| `/painel/overlay` | Overlay URL, preview, test alert, alert duration |
| `/painel/vozes` | Voices the donors can use |
| `/painel/saldo` | Balance and upcoming releases |
| `/painel/saques` | Payouts and Pix key |
| `/painel/verificacao` | Identity verification |
| `/painel/admin/financeiro`, `/painel/admin/vozes` | Ledger and voice catalog (ADMIN role) |
| `/doacao/[token]` | Pix payment and receipt |
| `/overlay/[segredo]` | Transparent page for OBS |
| `/dev/kyc`, `/dev/ferramentas` | Simulated identity check and test tools (only in test mode) |

## Not in the API yet

The spec has no endpoint to **create a donation / generate the Pix charge**, nor for wallet, payouts or alert widgets.
The donation page shows the full form and fee breakdown, but the "Gerar Pix" button is disabled until that endpoint exists.
