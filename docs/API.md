# TeamMatch REST API Reference

Base URL (local): `http://localhost:4000`
Authentication: `httpOnly; SameSite=Lax` JWT cookie (`tm_token`) or `Authorization: Bearer <token>`.
All `/api/*` responses include `Cache-Control: no-store`.

---

## 1. Health

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Verifies API and SQL database (`SELECT 1`) connectivity. |

---

## 2. Authentication (`/api/auth`)

| Method | Path | Auth / Rate Limit | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | Public · Rate-limited | Registers a `student` account (role forced to `student`), hashes password (`bcryptjs` cost 12), assigns/validates unique `studentCode`, sets `tm_token` cookie. |
| `POST` | `/api/auth/login` | Public · Rate-limited | Authenticates via `identifier` (email **or** `studentCode`) + `password`. Logs `failed_login` on invalid credentials. |
| `POST` | `/api/auth/demo-login` | Public (if `ENABLE_DEMO_LOGIN !== "false"`) | 1-click evaluator login for `general`, `student`, `recruiter`, `reviewer`, or `admin`. |
| `POST` | `/api/auth/logout` | Public | Clears `tm_token` cookie. |
| `GET` | `/api/auth/me` | `requireAuth` | Returns authenticated user, profile, skills, completion %, summary counts, and audit logs. |
| `POST` | `/api/auth/verify-email` | `requireAuth` | Validates email verification token. |
| `POST` | `/api/auth/request-password-reset` | Public · Rate-limited | Issues time-bounded reset token without leaking whether email exists. |
| `POST` | `/api/auth/reset-password` | Public · Rate-limited | Resets password using valid unexpired reset token. |

---

## 3. Student Profile (`/api/profile`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/profile` | `requireAuth` | Returns current user's profile, skills, completion %, and audit trail. |
| `PUT` | `/api/profile` | `requireAuth` | Updates `name`, `dept`, `graduationYear`, `roles`, `availability`, and optional `newSkill` (`self` tier). `cgpa` and `studentCode` remain read-only. |
| `POST` | `/api/profile/skills` | `requireAuth` | Adds a `self`-declared skill. |
| `DELETE` | `/api/profile/skills/:skillId` | `requireAuth` | Removes a skill owned by the authenticated student. |
| `PATCH` | `/api/profile/consent` | `requireAuth` | Toggles recruiter portfolio visibility (`consent: boolean`). |

---

## 4. Projects (`/api/projects`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/projects?q=&category=` | `requireAuth` | Lists projects filtered by search query and category, including `applied` status. |
| `POST` | `/api/projects/analyze` | `requireAuth` | Deterministic keyword analyzer returning suggested title, category, roles, skills, team size, duration, and hours. |
| `POST` | `/api/projects` | `requireAuth` | Creates a new project and logs to `AuditLog`. |
| `POST` | `/api/projects/:id/apply` | `requireAuth` | Submits an application (owners cannot apply to their own project). |

---

## 5. Teammate Matching (`/api/matches`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/matches` | `requireAuth` | Computes weighted 6-factor scores, `"why"` explanations, and team skill coverage matrix. |
| `PUT` | `/api/matches/weights` | `requireAuth` | Persists the 6 matching weight percentages (`0..100`). |
| `POST` | `/api/matches/team` | `requireAuth` | Toggles a candidate in/out of the user's team shortlist. |
| `POST` | `/api/matches/invite` | `requireAuth` | Sends `Invitation` records to selected team members. |

---

## 6. Team Workspace (`/api/workspace`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/workspace` | `requireAuth` | Returns Kanban tasks, selected team members, and received invitations. |
| `POST` | `/api/workspace/tasks` | `requireAuth` | Creates a task in column `0` (`To do`). |
| `PATCH` | `/api/workspace/tasks/:id` | `requireAuth` | Moves task between `0` (`To do`), `1` (`In progress`), and `2` (`Done`). |
| `DELETE` | `/api/workspace/tasks/:id` | `requireAuth` | Deletes an owned task. |
| `POST` | `/api/workspace/invitations/:id/accept` | `requireAuth` | Marks an invitation addressed to the user as accepted (`done: true`). |

---

## 7. Skill Verification (`/api/verification`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/verification` | `requireAuth` | Students see their own evidence; `reviewer`/`admin` see the review queue. |
| `POST` | `/api/verification` | `requireAuth` | Submits artifact evidence (rejects `javascript:`, `data:`, `vbscript:`, `file:` schemes) and sets advisory `anomalyFlag`. |
| `POST` | `/api/verification/:id/review` | `requireRole('reviewer', 'admin')` | Advances evidence through stages `1..4`, blocks self-approval, upgrades skill to `verified` at stage `4`, and logs `verification_reviewed`. |

---

## 8. Opportunities & Placement Hub (`/api/placement`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/placement/opportunities` | `requireAuth` | Returns student's rule-based eligibility (`cgpa` + required skills) per job. |
| `GET` | `/api/placement/hub` | `requireRole('recruiter', 'admin')` | Returns **only** `consent === true` students with deterministic eligibility before advisory match notes + `hiddenCount`. |
| `POST` | `/api/placement/jobs` | `requireRole('recruiter', 'admin')` | Creates a job listing (`title`, `skills`, `minCgpa`). |
| `POST` | `/api/placement/jobs/:jobId/shortlist` | `requireRole('recruiter', 'admin')` | Shortlists a consenting student who meets the CGPA rule. |

---

## 9. Portfolio & Mentors (`/api`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/portfolio` | `requireAuth` | Returns read-only institution CGPA, verified skills, evidence artifacts, and completed task count. |
| `GET` | `/api/mentors` | `requireAuth` | Lists mentors and whether the student has requested mentorship. |
| `POST` | `/api/mentors/:id/request` | `requireAuth` | Creates a mentorship request. |

---

## 10. Admin Security & RBAC (`/api/admin`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/admin/security-events` | `requireRole('admin')` | Lists the latest 50 server-recorded security events. |
| `GET` | `/api/admin/users` | `requireRole('admin')` | Lists accounts and roles for administrative review. |
| `PATCH` | `/api/admin/users/:id/role` | `requireRole('admin')` | Updates a user's role (`student`, `recruiter`, `reviewer`, `admin`) and logs `admin_role_change`. |
