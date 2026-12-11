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
cp .env.example .env.local      # set KIMPIX_API_URL to your backend (default http://localhost:8080)
npm run dev                     # http://localhost:3000
```

Without the backend, start the in-memory mock API in another terminal:

```bash
npm run mock                    # http://localhost:8080
```

Mock login: `ana@exemplo.com` / `uma-senha-bem-longa`. Every MFA / step-up code is `123456`.
The seeded creator page is `/doar/ana-live`.

## How it talks to the API

- `next.config.ts` proxies `/api/*` to `KIMPIX_API_URL`, so the `SESSION` and `XSRF-TOKEN` cookies are first-party.
- `src/lib/api/client.ts`
  - Fetches `GET /api/v1/auth/csrf` before the first POST and sends `X-XSRF-TOKEN` (read from the cookie, which the server rotates on login).
  - Parses errors as RFC 9457 Problem Details into `ApiError` (`status`, `code`, `fieldErrors`).
  - On **403 `step-up-required`** it opens the "Confirme que é você" dialog (`StepUpProvider`), and after the code is verified **repeats the original request automatically**. Pages never deal with step-up.
- `src/lib/api/types.ts` mirrors the OpenAPI schemas; `endpoints.ts` has one function per operation; `queries.ts` has the TanStack Query hooks.
- To generate types from the spec instead, copy `openapi.json` here and run `npm run gen:api`.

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
| `/painel/regras` | Fees, hold, payout, minimums, voice and terms |

## Not in the API yet

The spec has no endpoint to **create a donation / generate the Pix charge**, nor for wallet, payouts or alert widgets.
The donation page shows the full form and fee breakdown, but the "Gerar Pix" button is disabled until that endpoint exists.
