# Math Academy

Full-stack learning platform for a private mathematics school, built around the **Moroccan school system** (level + filière).
Administrators define the official programmes, one teacher per programme writes the content, and every piece of content goes
through an approval workflow before students see it. Students enroll, study lessons with real mathematical notation (KaTeX),
solve exercises and quizzes that are graded automatically, and follow their progress. The interface is available in
**French, English and Arabic** (right to left).

![Math Academy — public home page](docs/assets/screenshots/01-home.png)

---

## Contents

1. [Screenshots](#screenshots)
2. [Demo video](#demo-video)
3. [Main features](#main-features)
4. [User roles](#user-roles)
5. [Technology stack](#technology-stack)
6. [Architecture overview](#architecture-overview)
7. [Quick start](#quick-start)
8. [Testing](#testing)
9. [Internationalization](#internationalization)
10. [Production deployment](#production-deployment)
11. [Documentation](#documentation)

---

## Screenshots

All screenshots come from the running application (local Docker stack, development demo data with fictitious users).

| | |
|---|---|
| **Programme catalog** — filter by level and filière<br>![Catalog](docs/assets/screenshots/02-catalog.png) | **Programme page** — semesters, chapters, price, enrollment<br>![Programme](docs/assets/screenshots/03-programme-public.png) |
| **Login** — Keycloak (OIDC, Authorization Code + PKCE)<br>![Login](docs/assets/screenshots/05-login.png) | **Administrator dashboard** — key figures and pending work<br>![Admin dashboard](docs/assets/screenshots/06-admin-dashboard.png) |
| **Programme list** — teacher and open enrollment per programme<br>![Admin programmes](docs/assets/screenshots/07-admin-curricula.png) | **Programme editor** — semesters, modules, chapters, courses, lessons<br>![Programme editor](docs/assets/screenshots/08-admin-curriculum-semesters.png) |
| **Teacher — my programmes**<br>![Teacher programmes](docs/assets/screenshots/12-teacher-programmes.png) | **Teacher — lesson editor** (course files, summary, mind map, versions)<br>![Lesson editor](docs/assets/screenshots/14-teacher-lesson-editor.png) |
| **Lesson with KaTeX formulas**<br>![Lesson](docs/assets/screenshots/18-lesson-katex.png) | **Exercise** — answers graded instantly (expressions, numbers, MCQ)<br>![Exercise](docs/assets/screenshots/20-exercise.png) |
| **Student dashboard**<br>![Student dashboard](docs/assets/screenshots/16-student-dashboard.png) | **Student progress in a programme**<br>![Progress](docs/assets/screenshots/17-student-programme-progress.png) |
| **Chapter quizzes and exercises**<br>![Chapter quizzes](docs/assets/screenshots/19-student-chapter-quizzes.png) | **National exams** — past papers and solutions per programme<br>![National exams](docs/assets/screenshots/04-national-exams-public.png) |

More screens in [`docs/assets/screenshots/`](docs/assets/screenshots/): content reviews, enrollments, teacher dashboard,
chapter workspace, and the "new exam / contrôle" dialog.

## Demo video

[![Demo video (2 min 56 s)](docs/assets/screenshots/08-admin-curriculum-semesters.png)](docs/assets/demo/math-academy-demo.mp4)

**[▶ Watch the demo — `docs/assets/demo/math-academy-demo.mp4`](docs/assets/demo/math-academy-demo.mp4)** (2 min 56 s, 1280×720, no audio).
A real walkthrough of the local application:

1. Public site: home page, programme catalog, programme page.
2. Administrator: programme list and the programme editor (semesters, modules, chapters, courses, lessons).
3. Teacher: their programmes, a chapter's quizzes, then a new tip written with a formula and submitted for review.
4. Approval workflow: the administrator reviews the tip and publishes it.
5. Student: progress, the chapter where the published tip now appears, a lesson with KaTeX formulas, an exercise solved and
   graded automatically, and the results page.

## Main features

- **Official programme structure** — programme → 2 semesters → modules → chapters → courses → lessons; each chapter also
  has quizzes, online exercises, PDF exercise series and tips; each semester has its *contrôles*.
- **Versioned lesson content** — Markdown with `$…$` / `$$…$$` formulas, course files (PDF, video, links), a summary and a
  mind map (image or PDF). Students keep seeing the published version while a new one is reviewed.
- **Approval workflow** — teachers submit, administrators approve or request changes; can be switched off per programme.
- **Enrollment** — approved by an administrator, or open (one-click) per programme.
- **Assessment** — exercises (multiple choice, true/false, numeric with tolerance, algebraic expressions, open answers
  corrected by the teacher), timed quizzes with attempt limits, an error notebook, and per-question statistics.
- **Progress** — a lesson is mastered once read and its chapter's exercises and quizzes are passed.
- **National and regional exams, semester contrôles** — PDF papers and solutions (plus optional video), mock exams with a
  countdown, revision of exam exercises by chapter.
- **Lesson discussions, notifications, audit log** of every structure, content, enrollment, role and setting change.
- **Secure file delivery** — private MinIO bucket, short-lived pre-signed links checked against enrollment.

## User roles

| Role | Can |
|---|---|
| **Administrator** | Build programmes (semesters, modules, chapters, courses, lessons), choose the teacher, set the approval and enrollment rules, review content, approve enrollments and role requests, manage users and settings, read the audit log. |
| **Teacher** | Write everything in their programmes: lesson content, summaries, mind maps, quizzes, exercises, series, tips, exams and contrôles; correct open answers; answer students' questions; see question-by-question results. |
| **Student** | Enroll, study published lessons, solve exercises and quizzes, take mock exams, track progress, ask questions under lessons, request the teacher role. |

Roles are Keycloak realm roles read from the JWT; each user also has a profile row in PostgreSQL.

## Technology stack

| Layer | Stack |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui (Radix, sonner), i18next (FR / EN / AR, RTL), React Router 7, TanStack Query 5, Axios, react-markdown + KaTeX, Lucide, keycloak-js |
| Backend | Java 21, Spring Boot 3.5, Spring Security (OAuth2 Resource Server), Spring Data JPA / Hibernate, Flyway, PostgreSQL, springdoc |
| Identity | Keycloak 26 (OIDC, Authorization Code + PKCE, JWT) |
| Infrastructure | Docker Compose (dev and prod), Nginx, MinIO (S3-compatible file storage), Mailpit (dev SMTP), Caddy (prod TLS) |

## Architecture overview

```
Browser (React SPA) ──/api──▶ Nginx ──▶ Spring Boot API ──▶ PostgreSQL (Flyway migrations)
        │                                   │
        └── OIDC login ──▶ Keycloak ◀───────┘ JWT validation, admin API (role requests)
                                            └──▶ MinIO (private bucket, pre-signed URLs)
```

- **Backend** (`backend/src/main/java/com/mathacademy/`): `controller/` (public, learning, student, teacher, admin, files),
  `service/` (business rules, `AccessPolicy` for ownership / enrollment checks, `PublicationWorkflow`, storage),
  `entity/` (Curriculum, Semester, SemesterModule, Chapter, Course, Lesson, LessonContent, Resource, Quiz, Exercise,
  ChapterSeries, ChapterTip, Exam, Enrollment, UserProfile…), `repository/`, `dto/`, `mapper/`, `security/`, `config/`.
  Migrations in `resources/db/migration`, development demo data in `resources/db/devdata`.
- **Frontend** (`frontend/src/`): `auth/` (Keycloak), `services/` (Axios API modules), `hooks/` (React Query), `components/`,
  `layouts/` (public site and role-based dashboards), `pages/` (public / student / teacher / admin / shared), `i18n/`.

Database model, permissions and API map: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the diagrams in
[docs/redesign/](docs/redesign/) and [docs/diagrams/](docs/diagrams/).

## Quick start

Requirements: Docker Desktop (or Docker Engine + Compose v2).

```bash
cd math-academy
cp .env.example .env          # optional in dev: defaults work out of the box
docker compose up --build
```

The first start takes 2–4 minutes (Maven and npm builds, then the Keycloak realm import).

| Service | URL | Notes |
|---|---|---|
| Web app | http://localhost:3000 | Nginx serves the SPA and proxies `/api` to the backend |
| Keycloak | http://localhost:8080/admin | Master admin from `KC_ADMIN_USER` / `KC_ADMIN_PASSWORD` (`admin` / `admin` by default in dev) |
| API + Swagger | http://localhost:8081/swagger-ui.html | dev profile only |
| Mailpit | http://localhost:8025 | Verification and password-reset emails |
| MinIO console | http://localhost:9001 | Uploaded files, bucket `math-academy` (`MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD`) |
| PostgreSQL | localhost:5433 | Databases `mathacademy` and `keycloak` |

### Demo accounts — local development only

> These accounts exist only in the development realm import (`keycloak/realm-math-academy.json`). Remove them before any
> real deployment (see [Production deployment](#production-deployment)).

| User | Password | Role |
|---|---|---|
| `admin` | `Admin123!` | ADMIN |
| `teacher` | `Teacher123!` | TEACHER (teacher of the two published demo programmes) |
| `student` | `Student123!` | STUDENT (ACTIVE in the collège programme, PENDING in the 2ème Bac one) |

The `dev` profile loads three programmes (two published, one draft) with their semesters, modules, chapters, courses and
lessons, published content with formulas, two exercises, a quiz and two tips (`db/devdata`).

### Local development with hot reload

```bash
docker compose up postgres keycloak mailpit minio      # 1. infrastructure only

cd backend                                             # 2. API on http://localhost:8081
mvn spring-boot:run -Dspring-boot.run.profiles=dev     #    files on ./storage; STORAGE_TYPE=s3 + S3_SECRET_KEY for MinIO

cd frontend                                            # 3. SPA on http://localhost:5173 (/api proxied to :8081)
npm install
npm run dev
```

### Try the main flows

1. **Build a programme (admin):** Programmes → open a programme → in each semester add modules, then chapters, courses and
   lessons (rename, reorder, move, hide, delete) → choose the programme's teacher and its rules → *Publier*.
2. **Write content (teacher):** Mes programmes → open a chapter (quizzes, exercises, series, tips) or a lesson (course files,
   summary, mind map) → *Soumettre pour validation*.
3. **Review (admin):** Validations → *Examiner* → *Valider et publier* or request changes with a comment.
4. **Enroll and learn (student):** open a programme → enroll → read lessons, solve exercises (graded instantly; open answers
   wait for the teacher), take timed quizzes, mark lessons as read.
5. **Correct (teacher):** Corrections → grade open answers; the student is notified.
6. **Exams and contrôles:** Examens et contrôles → new paper (national, regional or semester contrôle) → upload subject and
   solution as PDF → submit → the administrator publishes it.
7. **Become a teacher:** as a student, Profil → request the TEACHER role; an administrator approves it in Utilisateurs.

### Configuration

All settings come from environment variables (see `.env.example`).

| Variable | Purpose |
|---|---|
| `KC_PUBLIC_URL` | Public Keycloak URL. Must equal the token `iss` prefix. |
| `KC_BACKEND_CLIENT_SECRET` | Secret of the `math-academy-backend` service-account client (substituted into the realm import) |
| `FRONTEND_URL` | Allowed redirect / web origin in Keycloak |
| `FILE_URL_SECRET` | HMAC key for signed file URLs (≥ 32 characters) |
| `CORS_ALLOWED_ORIGINS` | Only needed when the SPA and the API are on different origins |
| `SMTP_*` | Mail server used by Keycloak |
| `STORAGE_TYPE` | `s3` (MinIO, Docker default) or `local` (backend volume) |
| `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` | MinIO admin login, also used by the API |
| `S3_PUBLIC_URL` | MinIO URL as seen by the browser; pre-signed links point here |

Spring profiles: `dev` adds demo data and Swagger; `prod` has neither.

### File storage

| Type | Formats | Max size |
|---|---|---|
| PDF | `.pdf` | 50 MB |
| Image | `.png`, `.jpg`, `.webp`, `.gif` | 5 MB |
| Video | `.mp4`, `.webm`, `.ogg` | 200 MB (`MAX_UPLOAD_SIZE`) |
| Document | Word, PowerPoint, Excel, `.txt`, `.zip` | 50 MB |

The API checks type and size, stores the file in the private MinIO bucket and saves only its key in PostgreSQL. To open a
file, the SPA asks the API for an access URL; the API checks the caller's rights (teacher, administrator, or enrolled
student for published content) and returns a short-lived pre-signed URL. `StorageService` has two implementations chosen by
`STORAGE_TYPE`: `S3StorageService` and `LocalFileStorageService` (HMAC-signed `/api/public/files` URLs).

### Troubleshooting

| Symptom | Fix |
|---|---|
| API returns 401 for every call | `KC_PUBLIC_URL` must match the URL the browser uses for Keycloak (the token `iss`) |
| Realm changes are ignored | The import runs only once. Reset with `docker compose down -v` (wipes data). |
| New TEACHER role not visible | Profil → *Refresh my access*, or sign out and in again |
| `init-keycloak-db.sh` fails on Windows | The file must use LF line endings (enforced by `.gitattributes`) |
| Port 9001 already in use | Another MinIO console runs on the machine; stop it or change the published port in a local override |
| Flyway complains after switching dev → prod on the same DB | The demo data migration (`db/devdata`, `V101`) exists only in dev. Use a fresh database for prod. |

## Testing

```bash
cd backend  && mvn test            # unit, Mockito, WebMvc security, Testcontainers integration (needs Docker)
cd frontend && npm test            # Vitest + React Testing Library
cd frontend && npm run typecheck   # TypeScript
cd frontend && npm run build       # type check + production build
```

| Suite | Covers |
|---|---|
| `KeycloakJwtAuthenticationConverterTest` | Keycloak role mapping |
| `SignedUrlServiceTest` | Signed file URLs: expiry and tampering |
| `EnrollmentServiceTest` (Mockito) | Admin approval, duplicates, cancellation rules, transitions, audit |
| `AnswerGraderTest` | Multiple choice, numeric tolerance, expression equivalence, manual TEXT answers |
| `SecurityRulesWebMvcTest` | 401 / 403 / 200 per role and prefix; teachers cannot touch the programme structure |
| `AcademyFlowIntegrationTest` (Testcontainers) | Programme structure (semesters, modules, chapters, courses, lessons), teacher assignment per programme, versioned content and review, uploads and signed files, enrollment (approved and open), progress, exercises, quizzes, exams and contrôles, chapter series and tips, audit log, role approval |
| Frontend (`*.test.ts(x)`) | Route guard, curriculum card, Markdown + KaTeX rendering, question editor, forms, dialogs, error parsing, formatters, translation keys (FR / EN / AR) |
| End-to-end (`frontend/e2e/`, Playwright) | Real Keycloak login for each role, public site, mobile menu, student lessons (KaTeX), teacher programmes and chapters, admin pages, access denied for a student on `/admin` |

End-to-end tests run against the running Docker stack (http://localhost:3000) with the demo accounts and only open and cancel
dialogs:

```bash
cd frontend
npx playwright install chromium     # once
npm run e2e                         # or PW_CHANNEL=chrome npm run e2e to use the installed Chrome
npm run e2e:report
```

## Internationalization

The interface is translated with **i18next / react-i18next** (lesson content and API messages are not translated).

- Files: `frontend/src/i18n/locales/{fr,en,ar}/{common,public,account,student,teacher,admin}.json`. French is the default and
  the fallback; `t('…')` keys are type-checked against the French files, and `locales.test.ts` fails if English or Arabic is
  missing a key.
- `LanguageSwitcher` changes the language without reloading and stores it in `localStorage`; `<html lang dir>` follow it, so
  Arabic is right to left.
- RTL: use logical Tailwind classes (`ms-`, `pe-`, `start-`, `text-start`, `border-s`…) and `rtl:-scale-x-100` on directional
  icons. Formulas (KaTeX) always stay left to right.

## Production deployment

Step-by-step guide for a VPS (HTTPS with Caddy, settings, first administrator, updates, backups):
**[docs/DEPLOY.md](docs/DEPLOY.md)**.

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Before going live:

1. Put a TLS reverse proxy in front of the app, Keycloak and MinIO; set `KC_PUBLIC_URL`, `FRONTEND_URL`,
   `VITE_KEYCLOAK_URL` and `S3_PUBLIC_URL` to the https URLs.
2. Replace every `change-me` value in `.env` (start from `.env.production.example`) and set a real SMTP server. Never commit
   the `.env` file.
3. Remove the demo users from the realm file before the first import, or delete them in the Keycloak console.
4. Give the API its own MinIO user instead of the root keys.
5. Back up the `pgdata` and `miniodata` volumes (and `storage` if `STORAGE_TYPE=local`).

Database changes are Flyway migrations applied automatically when the backend starts.

## Documentation

| Document | Content |
|---|---|
| [docs/DEPLOY.md](docs/DEPLOY.md) | Production deployment on a VPS |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Components, ER diagram, security, file storage |
| [docs/redesign/ARCHITECTURE.md](docs/redesign/ARCHITECTURE.md) | Curriculum redesign: permissions, workflow, API map (use-case, class and ER diagrams in `docs/redesign/`) |
| [docs/diagrams/](docs/diagrams/) | Database and file-storage diagrams |
| [docs/Guide-utilisation-Math-Academy.pdf](docs/Guide-utilisation-Math-Academy.pdf) | User guide (French) |
| [docs/assets/](docs/assets/) | Screenshots and demo video used in this README |
