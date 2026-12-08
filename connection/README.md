# TeamMatch 3-Folder Architecture

This project is cleanly separated into **3 major folders**, each owning a distinct layer:

| Folder | Layer | Responsibility & Files |
| --- | --- | --- |
| **`1. frontend/`** | **Presentation & UI** | Next.js 15 / React 19 UI components (`AppShell.tsx`, `AuthModal.tsx`, `LandingView.tsx`, `ErrorBoundary.tsx`), pages (`app/page.tsx`, `app/layout.tsx`), editorial styles (`globals.css`), Netlify security headers (`netlify.toml`), and Next config (`next.config.ts`). |
| **`2. backend/`** | **API Server, Auth & Database** | Express server (`src/index.js`), JWT + RBAC middleware (`src/middleware/auth.js`, `rateLimit.js`), REST endpoints (`src/routes/*.js`), Prisma SQLite/PostgreSQL schema & seed (`prisma/schema.prisma`, `prisma/seed.js`), pure domain helpers (`src/utils/*.js`), and automated unit/security tests (`scripts/test-*.js`). |
| **`3. connection/`** | **Frontend ↔ Backend Bridge** | Shared API route manifest (`endpoints.json`), shared TypeScript data contracts (`types.ts`), HTTP/cookie transport client (`client.ts`), client identity guard (`identityGuard.ts`), backend identity link verifier (`identityBridge.js`), and shared CORS/cookie policy (`corsConfig.js`). |

## Identity Integrity Guarantee

Both `connection/identityBridge.js` (server) and `connection/identityGuard.ts` (client) verify on every auth and profile response that:
1. `bundle.user.id === bundle.profile.userId` (authenticated UID matches the profile owner UID).
2. `bundle.user.email.toLowerCase() === bundle.profile.email.toLowerCase()` (login email matches the profile email).
3. On mismatch or logout, cached profile/workspace state is wiped immediately and a safe error is surfaced rather than showing another user's name.
