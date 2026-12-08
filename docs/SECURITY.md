# TeamMatch Security & Audit Report

## 1. Trust Boundaries & Architecture

```text
Browser (Next.js 15) ──[httpOnly SameSite=Lax JWT Cookie]──▶ Express API + Zod + RBAC ──▶ Prisma ORM ──▶ SQLite / PostgreSQL
```

- **No browser-stored tokens or secrets:** JWTs are issued in `httpOnly` cookies (`tm_token`) — never written to `localStorage` or `sessionStorage`.
- **Authoritative DB role checks:** `requireAuth` queries the user's current `role` from the database on every request; `requireRole(...)` enforces RBAC server-side and logs `403` attempts.
- **Consent & Eligibility Invariants:**
  - Non-consenting students (`consent = false`) are filtered out on the server in `GET /api/placement/hub`; recruiters receive only an aggregate `hiddenCount`.
  - Rule-based CGPA and required-skill checks run deterministically before any advisory match text.
  - Institution-sourced `cgpa` and `studentCode` cannot be modified via student profile endpoints.

---

## 2. 5-Pillar Audit Summary

| Pillar | Key Controls Implemented |
| --- | --- |
| **Security** | `bcryptjs` (cost 12), `httpOnly` JWT cookies, fail-fast `JWT_SECRET` in production, student-only self-signup, reviewer-only verification approval (self-review blocked), recruiter-only placement hub, `rateLimit` (`429`), `helmet`, `100kb` JSON limit, `Cache-Control: no-store`, URL scheme validation (`javascript:`/`data:`/`vbscript:`/`file:` rejected), control-char sanitization, Netlify `CSP` + `HSTS` + `X-Frame-Options: DENY` + `X-Content-Type-Options: nosniff`. |
| **Accessibility** | Skip-to-content links (`#main-content`, `#pg`), semantic `<main>` and `<nav aria-label>` landmarks, `aria-expanded` on sidebar toggle, `aria-pressed` on theme toggle, `aria-labelledby` + `Escape` key handling on all modals, `aria-invalid` on failed auth inputs, `role="alert"` inline error banners, `prefers-reduced-motion` support. |
| **Reliability** | React `ErrorBoundary` recovery UI, 12s `AbortController` fetch timeouts with clear offline/timeout errors, double-submit `runGuarded` locks, inline retry banners on view fetch failures, startup auto-seeding for empty DBs, graceful `SIGINT`/`SIGTERM` Prisma disconnect, clean JSON 404/413/400 error handlers. |
| **Testing** | Pure domain & security unit tests (`npm run test:unit`), full 10-scenario RBAC/API integration suite (`npm run test:api`), self-contained `npm test` runner (`test-all.js`), frontend `npm run typecheck`, and GitHub Actions CI workflow (`.github/workflows/ci.yml`). |
| **Documentation** | [README.md](../README.md), [API.md](./API.md), [SECURITY.md](./SECURITY.md), `.env.example` templates, and 1-command `start-demo.ps1` / `start-demo.sh` scripts. |

---

## 3. Production Hardening Checklist

1. Set a 32+ character random `JWT_SECRET` and `NODE_ENV=production`.
2. Set `ENABLE_DEMO_LOGIN="false"` to disable 1-click demo login in production.
3. Switch `provider = "postgresql"` in `backend/prisma/schema.prisma` and use SSL-enforced `DATABASE_URL`.
4. Set `FRONTEND_ORIGIN` strictly to your deployed HTTPS origin(s).
5. Verify HTTPS security headers via `netlify.toml`.
