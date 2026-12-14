// In-memory mock of the KimPix API v1, for frontend development without the real backend.
// Run: npm run mock  (listens on :8080, which is the default KIMPIX_API_URL).
// Every MFA / step-up / e-mail code is 123456. Recovery codes are aaaaa-00001 ... aaaaa-00010.
// Seeded creator page: /doar/ana-live (login ana@exemplo.com / uma-senha-bem-longa, MFA by e-mail).
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const PORT = Number(process.env.PORT ?? 8080);
const CODE = "123456";
const RECOVERY = Array.from({ length: 10 }, (_, i) => `aaaaa-${String(i + 1).padStart(5, "0")}`);
const TERMS = "rascunho-2026-12";

const platform = {
  audioMessageMaxSeconds: 45,
  audioMessageMinAmountFloor: "5.00",
  donationMaxAmount: "5000.00",
  donationMinAmountFloor: "1.00",
  feeMinAmount: "0.10",
  feePercentage: "3.00",
  messageMaxChars: 500,
  payoutMinAmount: "1.00",
};

const users = new Map(); // id -> user
const sessions = new Map(); // sid -> { userId?, pending?, stepUpUntil? }
const slugs = new Map(); // slug -> userId (current and old)

function addUser(u) {
  const user = {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    emailVerified: false,
    hasPassword: true,
    mfaMethod: null,
    mfaEnabledAt: null,
    recoveryLeft: 0,
    role: "USER",
    recipient: null,
    ...u,
  };
  users.set(user.id, user);
  return user;
}

const ana = addUser({
  displayName: "Ana Live",
  email: "ana@exemplo.com",
  password: "uma-senha-bem-longa",
  emailVerified: true,
  mfaMethod: "EMAIL_OTP",
  mfaEnabledAt: new Date().toISOString(),
});
ana.recipient = {
  id: randomUUID(),
  bio: "Lives de música toda sexta às 20h. 🎸",
  createdAt: new Date().toISOString(),
  documentMasked: "***.982.247-**",
  minDonationAmount: "2.00",
  personType: "PF",
  slug: "ana-live",
  slugChangeAvailableAt: null,
  socialLinks: [
    { network: "TWITCH", handle: "ana_live", url: "https://www.twitch.tv/ana_live" },
    { network: "INSTAGRAM", handle: "ana.live", url: "https://www.instagram.com/ana.live" },
  ],
  status: "ACTIVE",
  termsAcceptedAt: new Date().toISOString(),
  termsVersion: TERMS,
};
slugs.set("ana-live", ana.id);

const socialUrl = {
  TWITCH: (h) => `https://www.twitch.tv/${h}`,
  KICK: (h) => `https://kick.com/${h}`,
  YOUTUBE: (h) => `https://www.youtube.com/@${h}`,
  INSTAGRAM: (h) => `https://www.instagram.com/${h}`,
  TIKTOK: (h) => `https://www.tiktok.com/@${h}`,
  X: (h) => `https://x.com/${h}`,
};

/* ------------------------------------------------------------ helpers */

const meDto = (u) => ({
  id: u.id,
  createdAt: u.createdAt,
  displayName: u.displayName,
  email: u.email,
  emailVerified: u.emailVerified,
  hasPassword: u.hasPassword,
  mfaMethod: u.mfaMethod,
  role: u.role,
});
const recipientDto = (u) => ({ ...u.recipient, pageUrl: `http://localhost:3000/doar/${u.recipient.slug}` });

class Problem extends Error {
  constructor(status, code, detail, extra = {}) {
    super(detail);
    Object.assign(this, { status, code, extra });
  }
}

function parseCookies(req) {
  return Object.fromEntries((req.headers.cookie ?? "").split(/;\s*/).filter(Boolean).map((c) => c.split("=").map(decodeURIComponent)));
}

async function readBody(req) {
  let raw = "";
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

function verifyCode(code, user) {
  return code === CODE || (user?.mfaMethod === "APP_TOTP" && RECOVERY.includes(code) && user.recoveryLeft-- > 0);
}

/* ------------------------------------------------------------ server */

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const path = url.pathname;
  const cookies = parseCookies(req);
  const setCookies = [];
  let sid = cookies.SESSION;
  if (!sid || !sessions.has(sid)) {
    sid = randomUUID();
    sessions.set(sid, {});
    setCookies.push(`SESSION=${sid}; Path=/; HttpOnly; SameSite=Lax`);
  }
  const session = sessions.get(sid);
  if (!cookies["XSRF-TOKEN"]) {
    session.csrf = randomUUID();
    setCookies.push(`XSRF-TOKEN=${session.csrf}; Path=/; SameSite=Lax`);
  } else session.csrf = cookies["XSRF-TOKEN"];

  const send = (status, body) => {
    const headers = { "Set-Cookie": setCookies };
    if (body !== undefined) headers["Content-Type"] = status >= 400 ? "application/problem+json" : "application/json";
    res.writeHead(status, headers);
    res.end(body === undefined ? undefined : JSON.stringify(body));
  };
  const rotateCsrf = () => {
    session.csrf = randomUUID();
    setCookies.push(`XSRF-TOKEN=${session.csrf}; Path=/; SameSite=Lax`);
  };

  try {
    await new Promise((r) => setTimeout(r, 250)); // feel a bit like a network
    const m = req.method;
    if (m !== "GET" && req.headers["x-xsrf-token"] !== session.csrf) throw new Problem(403, "invalid-csrf-token", "Token CSRF inválido.");
    const body = m === "GET" || m === "DELETE" ? {} : await readBody(req);
    const user = session.userId ? users.get(session.userId) : null;
    const needUser = () => {
      if (!user) throw new Problem(401, "unauthorized", "Faça login.");
      return user;
    };
    const needStepUp = () => {
      if (!session.stepUpUntil || session.stepUpUntil < Date.now())
        throw new Problem(403, "step-up-required", "Confirme sua identidade.", { method: user.mfaMethod ?? "EMAIL_OTP" });
    };
    const needVerifiedEmail = () => {
      if (!user.emailVerified) throw new Problem(409, "email-not-verified", "Confirme seu e-mail antes de continuar.");
    };
    const route = `${m} ${path}`;
    console.log(route);

    switch (route) {
      case "GET /api/v1/auth/csrf":
        return send(200, { headerName: "X-XSRF-TOKEN", token: session.csrf });
      case "GET /api/v1/auth/providers":
        return send(200, { google: false, googleLoginUrl: "/oauth2/authorization/google" });
      case "POST /api/v1/auth/register": {
        if ([...users.values()].some((u) => u.displayName.toLowerCase() === String(body.displayName).trim().toLowerCase()))
          throw new Problem(409, "display-name-taken", "Este nome de exibição já está em uso.");
        if (![...users.values()].some((u) => u.email === body.email))
          addUser({ displayName: body.displayName.trim(), email: body.email, password: body.password });
        return send(202, { message: "Se o e-mail puder ser usado, enviamos um link de confirmação." });
      }
      case "POST /api/v1/auth/login": {
        const u = [...users.values()].find((x) => x.email === body.email && x.password === body.password);
        if (!u) throw new Problem(401, "bad-credentials", "E-mail ou senha incorretos.");
        if (u.mfaMethod) {
          session.pending = { userId: u.id, until: Date.now() + 600_000 };
          return send(202, { mfaRequired: true, method: u.mfaMethod, message: "Digite o código." });
        }
        session.userId = u.id;
        rotateCsrf();
        return send(200, meDto(u));
      }
      case "POST /api/v1/auth/logout":
        sessions.delete(sid);
        return send(204);
      case "GET /api/v1/auth/mfa":
        if (!session.pending || session.pending.until < Date.now()) throw new Problem(401, "mfa-login-expired", "Nenhum login pendente.");
        return send(200, { mfaRequired: true, method: users.get(session.pending.userId).mfaMethod });
      case "POST /api/v1/auth/mfa/email-code":
        return send(204);
      case "POST /api/v1/auth/mfa/verify": {
        if (!session.pending || session.pending.until < Date.now()) throw new Problem(401, "mfa-login-expired", "O login expirou.");
        const u = users.get(session.pending.userId);
        if (!verifyCode(body.code, u)) throw new Problem(400, "invalid-mfa-code", "Código inválido.");
        session.userId = u.id;
        delete session.pending;
        rotateCsrf();
        return send(200, meDto(u));
      }
      case "POST /api/v1/auth/email-verification/confirm": {
        // Mock: any token confirms the e-mail of the signed-in user (or the newest unconfirmed one).
        const u = user ?? [...users.values()].reverse().find((x) => !x.emailVerified);
        if (!u || !body.token) throw new Problem(400, "invalid-token", "Link inválido ou expirado.");
        u.emailVerified = true;
        return send(204);
      }
      case "POST /api/v1/auth/email-verification/resend":
        needUser();
        if (session.resentAt && Date.now() - session.resentAt < 60_000) throw new Problem(429, "too-many-requests", "Aguarde um minuto.");
        session.resentAt = Date.now();
        console.log(`  [mock] confirmation link for ${user.email}: http://localhost:3000/confirmar-email?token=mock`);
        return send(204);
      case "POST /api/v1/auth/password-reset":
        return send(202, { message: "Se houver uma conta com esse e-mail, enviamos um link." });
      case "POST /api/v1/auth/password-reset/confirm":
        return send(204);

      case "GET /api/v1/me":
        return send(200, meDto(needUser()));
      case "PATCH /api/v1/me":
        needUser().displayName = body.displayName.trim();
        return send(200, meDto(user));
      case "PUT /api/v1/me/password":
        needUser();
        needStepUp();
        user.password = body.newPassword;
        user.hasPassword = true;
        return send(204);
      case "GET /api/v1/me/step-up":
        needUser();
        return send(200, {
          method: user.mfaMethod ?? "EMAIL_OTP",
          verifiedUntil: session.stepUpUntil > Date.now() ? new Date(session.stepUpUntil).toISOString() : null,
        });
      case "POST /api/v1/me/step-up":
        needUser();
        if (!verifyCode(body.code, user)) throw new Problem(400, "invalid-code", "Código inválido.");
        session.stepUpUntil = Date.now() + 600_000;
        return send(200, { method: user.mfaMethod ?? "EMAIL_OTP", verifiedUntil: new Date(session.stepUpUntil).toISOString() });
      case "POST /api/v1/me/step-up/email-code":
        needUser();
        if (user.mfaMethod === "APP_TOTP") throw new Problem(409, "use-app", "Use o aplicativo autenticador.");
        needVerifiedEmail();
        return send(204);

      case "GET /api/v1/me/mfa":
        needUser();
        return send(200, { method: user.mfaMethod, enabledAt: user.mfaEnabledAt, recoveryCodesRemaining: user.recoveryLeft });
      case "POST /api/v1/me/mfa/email":
        needUser();
        needVerifiedEmail();
        needStepUp();
        Object.assign(user, { mfaMethod: "EMAIL_OTP", mfaEnabledAt: new Date().toISOString(), recoveryLeft: 0 });
        return send(200, { method: user.mfaMethod, enabledAt: user.mfaEnabledAt, recoveryCodesRemaining: 0 });
      case "DELETE /api/v1/me/mfa":
        needUser();
        needStepUp();
        if (user.recipient) throw new Problem(409, "mfa-required", "Criadores não podem desligar o MFA.");
        Object.assign(user, { mfaMethod: null, mfaEnabledAt: null, recoveryLeft: 0 });
        return send(204);
      case "POST /api/v1/me/mfa/totp": {
        needUser();
        needVerifiedEmail();
        needStepUp();
        session.totpUntil = Date.now() + 600_000;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21"><rect width="21" height="21" fill="#fff"/>${Array.from({ length: 120 }, (_, i) => `<rect x="${(i * 7) % 21}" y="${(i * 11) % 21}" width="1" height="1"/>`).join("")}<rect x="0" y="0" width="7" height="7" fill="none" stroke="#000"/><rect x="14" y="0" width="7" height="7" fill="none" stroke="#000"/><rect x="0" y="14" width="7" height="7" fill="none" stroke="#000"/></svg>`;
        return send(200, {
          expiresAt: new Date(session.totpUntil).toISOString(),
          otpauthUri: `otpauth://totp/KimPix:${user.email}?secret=JBSWY3DPEHPK3PXP&issuer=KimPix`,
          qrCode: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
          secret: "JBSWY3DPEHPK3PXP",
        });
      }
      case "POST /api/v1/me/mfa/totp/confirm":
        needUser();
        if (!session.totpUntil || session.totpUntil < Date.now()) throw new Problem(409, "totp-setup-expired", "A configuração expirou.");
        if (body.code !== CODE) throw new Problem(400, "invalid-mfa-code", "Código inválido.");
        Object.assign(user, { mfaMethod: "APP_TOTP", mfaEnabledAt: new Date().toISOString(), recoveryLeft: 10 });
        return send(200, { recoveryCodes: RECOVERY });
      case "POST /api/v1/me/mfa/recovery-codes":
        needUser();
        needStepUp();
        if (user.mfaMethod !== "APP_TOTP") throw new Problem(409, "not-totp", "Só para aplicativo autenticador.");
        user.recoveryLeft = 10;
        return send(200, { recoveryCodes: RECOVERY });

      case "GET /api/v1/public/platform-info":
        return send(200, platform);

      case "GET /api/v1/recipients/activation":
        needUser();
        return send(200, {
          alreadyRecipient: !!user.recipient,
          emailVerified: user.emailVerified,
          mfaEnabled: !!user.mfaMethod,
          canActivate: !user.recipient && user.emailVerified && !!user.mfaMethod,
          termsVersion: TERMS,
        });
      case "POST /api/v1/recipients": {
        needUser();
        if (user.recipient) throw new Problem(409, "already-recipient", "A conta já é de criador.");
        if (!user.emailVerified) throw new Problem(409, "email-not-verified", "Confirme seu e-mail.");
        if (!user.mfaMethod) throw new Problem(409, "mfa-not-enabled", "Ligue o MFA.");
        needStepUp();
        if (body.acceptedTermsVersion !== TERMS) throw new Problem(409, "terms-outdated", "Termos desatualizados.", { currentVersion: TERMS });
        if (!body.adult) throw new Problem(400, "adult", "É preciso ter 18 anos ou mais.");
        const slug = String(body.slug).toLowerCase();
        if (!/^[a-z0-9-]{3,30}$/.test(slug)) throw new Problem(400, "invalid-slug", "Endereço inválido.");
        if (slugs.has(slug)) throw new Problem(409, "slug-taken", "Este endereço já está em uso.");
        const digits = String(body.document).replace(/[^0-9A-Za-z]/g, "");
        user.recipient = {
          id: randomUUID(),
          bio: null,
          createdAt: new Date().toISOString(),
          documentMasked: body.personType === "PF" ? `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**` : `**.${digits.slice(2, 5)}.${digits.slice(5, 8)}/****-**`,
          minDonationAmount: "1.00",
          personType: body.personType,
          slug,
          slugChangeAvailableAt: null,
          socialLinks: [],
          status: "ACTIVE",
          termsAcceptedAt: new Date().toISOString(),
          termsVersion: TERMS,
        };
        slugs.set(slug, user.id);
        return send(201, recipientDto(user));
      }
      case "GET /api/v1/recipients/me":
        needUser();
        if (!user.recipient) throw new Problem(404, "not-a-recipient", "A conta não é de criador.");
        return send(200, recipientDto(user));
      case "PATCH /api/v1/recipients/me": {
        needUser();
        const r = user.recipient;
        if (!r) throw new Problem(404, "not-a-recipient", "A conta não é de criador.");
        if (body.bio !== undefined && body.bio !== null) r.bio = body.bio === "" ? null : body.bio;
        if (body.minDonationAmount) {
          const v = Number(body.minDonationAmount);
          if (v < 1 || v > 5000)
            throw new Problem(400, "invalid-amount", "Valor fora dos limites.", { errors: { minDonationAmount: "Entre R$ 1,00 e R$ 5.000,00" } });
          r.minDonationAmount = v.toFixed(2);
        }
        if (Array.isArray(body.socialLinks))
          r.socialLinks = body.socialLinks.map((l) => ({ ...l, url: socialUrl[l.network](l.handle) }));
        return send(200, recipientDto(user));
      }
      case "PUT /api/v1/recipients/me/slug": {
        needUser();
        const r = user.recipient;
        const slug = String(body.slug).toLowerCase();
        if (r.slugChangeAvailableAt && new Date(r.slugChangeAvailableAt) > new Date())
          throw new Problem(409, "slug-change-too-soon", "Aguarde para trocar de novo.", { availableAt: r.slugChangeAvailableAt });
        if (slugs.has(slug) && slugs.get(slug) !== user.id) throw new Problem(409, "slug-taken", "Este endereço já está em uso.");
        r.slug = slug;
        slugs.set(slug, user.id);
        r.slugChangeAvailableAt = new Date(Date.now() + 30 * 86_400_000).toISOString();
        return send(200, recipientDto(user));
      }
      case "GET /api/v1/recipients/me/rules": {
        needUser();
        const ex = (g) => {
          const fee = Math.max(Math.round(g * 3) / 100, 0.1);
          return { gross: g.toFixed(2), fee: fee.toFixed(2), net: (g - fee).toFixed(2) };
        };
        return send(200, {
          fee: { percentage: "3.00", minAmount: "0.10", examples: [2, 10, 50, 100].map(ex), donorPaysFeeExample: { gross: "10.31", fee: "0.31", net: "10.00" } },
          hold: { currentHours: 48, newRecipientHours: 48, trustedRecipientHours: 2, trustAfterDays: 30, medLookbackDays: 90, trusted: false },
          minimums: { minDonationAmount: user.recipient.minDonationAmount, donationFloor: "1.00", donationMax: "5000.00", audioMessageDefault: "10.00", audioMessageFloor: "5.00" },
          payout: { minAmount: "1.00", freePerMonth: 4, feeAmount: "1.00", holderDocument: user.recipient.documentMasked, verificationPending: true },
          pixKeyChange: { cooldownHours: 72 },
          terms: { acceptedVersion: TERMS, currentVersion: TERMS, acceptedAt: user.recipient.termsAcceptedAt },
          voice: { fullLengthMinAmount: "10.00", messageMaxChars: 500, reducedMaxChars: 120 },
        });
      }
      case "GET /api/v1/recipients/slug-availability": {
        needUser();
        const slug = String(url.searchParams.get("slug") ?? "").toLowerCase();
        const own = slugs.get(slug) === user.id;
        const reason = !/^[a-z0-9-]{3,30}$/.test(slug) ? "INVALID" : ["admin", "api", "kimpix"].includes(slug) ? "RESERVED" : slugs.has(slug) && !own ? "TAKEN" : null;
        return send(200, { slug, available: !reason, reason, message: null });
      }
    }

    const pub = path.match(/^\/api\/v1\/public\/recipients\/([^/]+)$/);
    if (m === "GET" && pub) {
      const owner = users.get(slugs.get(decodeURIComponent(pub[1]).toLowerCase()));
      if (!owner?.recipient) throw new Problem(404, "recipient-not-found", "Criador não encontrado.");
      const r = owner.recipient;
      return send(200, {
        bio: r.bio,
        displayName: owner.displayName,
        maxDonationAmount: "5000.00",
        minDonationAmount: r.minDonationAmount,
        slug: r.slug,
        socialLinks: r.socialLinks,
        verified: r.status === "VERIFIED",
      });
    }

    throw new Problem(404, "not-found", `Rota não encontrada: ${route}`);
  } catch (e) {
    if (e instanceof Problem) {
      return send(e.status, { type: `https://kimpix.com.br/problems/${e.code}`, title: e.code, status: e.status, detail: e.message, ...e.extra });
    }
    console.error(e);
    return send(500, { title: "Erro interno", status: 500, detail: String(e) });
  }
}).listen(PORT, () => console.log(`KimPix mock API on http://localhost:${PORT}`));
