# Math Academy

Full-stack platform for a private mathematics school. Administrators define the official curriculum (programme → 2 semesters → chapters → courses → lessons) and assign one teacher per programme; teachers write versioned lesson content (course, summary, mind map) with KaTeX formulas and files, and for each chapter its quizzes, exercises, PDF exercise series and tips, plus each semester's contrôles, all through an approval workflow; students enroll (admin-approved), study, get graded automatically or by their teacher, and track their progress. Curricula follow the Moroccan system (level + filière), each has a *national exams* section (past papers + corrigés), and the whole interface is in French.

| Layer | Stack |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui (Radix, sonner), i18next (FR / EN / AR, RTL), React Router 7, TanStack Query 5, Axios, react-markdown + KaTeX, Lucide, keycloak-js |
| Backend | Java 21, Spring Boot 3.5, Spring Security (OAuth2 Resource Server), Spring Data JPA / Hibernate, Flyway, PostgreSQL, springdoc |
| Identity | Keycloak 26 (OIDC, Authorization Code + PKCE, JWT) |
| Infra | Docker Compose (dev and prod), Nginx, MinIO (file storage), Mailpit (dev SMTP) |

Architecture, database model, permissions, workflow and API map: **[docs/redesign/ARCHITECTURE.md](docs/redesign/ARCHITECTURE.md)** (use-case, class and ER diagrams in [docs/redesign/](docs/redesign/)).

---

## 1. Quick start (Docker)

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
| Keycloak | http://localhost:8080/admin | Master admin: `admin / admin` (or `.env` values) |
| API + Swagger | http://localhost:8081/swagger-ui.html | dev profile only |
| Mailpit | http://localhost:8025 | Verification and password-reset emails |
| MinIO console | http://localhost:9001 | Uploaded files, bucket `math-academy`. Login: `MINIO_ROOT_USER / MINIO_ROOT_PASSWORD` |
| PostgreSQL | localhost:5433 | DBs `mathacademy` and `keycloak` |

### Demo accounts (realm `math-academy`)

| User | Password | Role |
|---|---|---|
| `admin` | `Admin123!` | ADMIN |
| `teacher` | `Teacher123!` | TEACHER (assigned to the demo lessons) |
| `student` | `Student123!` | STUDENT (ACTIVE in *Middle School Mathematics*, PENDING in *Baccalaureate Mathematics*) |

The dev profile loads three curricula (two published, one draft), their semesters, chapters, courses and lessons, teacher assignments, published content with formulas, a content version waiting for review, two exercises and a quiz (`db/devdata`). They are linked to the fixed user IDs in `keycloak/realm-math-academy.json`.

## 2. Local development (hot reload)

```bash
# 1. Infrastructure only
docker compose up postgres keycloak mailpit minio

# 2. Backend  (http://localhost:8081)
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=dev   # files on ./storage; set STORAGE_TYPE=s3 + S3_SECRET_KEY to use MinIO

# 3. Frontend (http://localhost:5173; /api proxied to :8081)
cd frontend
npm install
npm run dev
```

## 3. Try the main flows

1. **Build the curriculum (admin):** Administration → Curricula → open a curriculum → in each of the two semesters, add, rename, reorder (↑ ↓), move, activate / deactivate or delete chapters, courses and lessons → pick the programme's teacher → *Publish*.
2. **Write a lesson (teacher):** My lessons → open a lesson → write Markdown with `$…$` / `$$…$$` formulas (live preview) → upload PDFs, images or videos (MinIO) → add exercises and quizzes → *Submit for review*.
3. **Review (admin):** Reviews → open the item → *Approve & publish* or *Request changes* with a comment. With Settings → *Content approval* off, teachers publish directly.
4. **Enroll (student):** Curricula → *Request enrollment* → the admin approves it in Enrollments.
5. **Learn (student):** open the curriculum → read lessons, open files (pre-signed links), solve exercises (graded instantly; open answers wait for the teacher), take timed quizzes, *Mark as completed*.
6. **Correct (teacher):** Corrections → grade open answers; the student is notified.
7. **Become a teacher:** as a student, Profile → *Send request* (TEACHER); an admin approves it in Users → Role requests. The API grants the role in Keycloak through its service account.
8. **Audit (admin):** Audit log lists every structure, content, enrollment, role and setting change.
9. **Past exams (teacher → admin → student):** Examens nationaux → *Nouvel examen* (national / régional, year, session) → upload the paper and the solution as PDF (+ optional video link) → *Soumettre* → the admin validates it in *Validations* → it appears in the curriculum's *Examens nationaux* tab. The list is public; the PDFs open only for enrolled students.
10. **Browse by level:** `/niveaux` lists Primaire, Collège, Tronc commun, 1ère Bac, 2ème Bac and Supérieur with their filières; each links to the filtered catalog (`/curricula?level=SECOND_BAC&stream=SCIENCES_ECONOMIQUES`).

## 4. Tests

```bash
cd backend  && mvn test          # unit, Mockito, WebMvc security, Testcontainers integration
cd frontend && npm test          # Vitest + React Testing Library
cd frontend && npm run typecheck
```

| Suite | Covers |
|---|---|
| `KeycloakJwtAuthenticationConverterTest` | Keycloak role mapping |
| `SignedUrlServiceTest` | Signed file URLs: expiry and tampering |
| `EnrollmentServiceTest` (Mockito) | Admin approval, duplicates, cancellation rules, transitions, audit |
| `AnswerGraderTest` | Multiple choice, numeric tolerance, math-expression equivalence, manual TEXT answers |
| `SecurityRulesWebMvcTest` | 401/403/200 per role and prefix; teachers cannot touch the curriculum structure |
| `AcademyFlowIntegrationTest` (Testcontainers, needs Docker; skipped otherwise) | Admin-only structure and reordering, teacher assignment, versioned content + review / rejection / direct publication, uploads and signed files, admin-approved enrollment, progress → completion, exercises (auto + manual grading, locking), quizzes (attempt limit, answer visibility), audit log, role approval |
| Frontend (`*.test.ts(x)`) | Route guard, curriculum card, Markdown + KaTeX rendering (no raw HTML), question editor, contact form, confirm dialog, error parsing, formatters |
| End-to-end (`frontend/e2e/`, Playwright) | Real Keycloak login for student / teacher / admin; public site (levels, filtered catalog, programme tabs, contact validation, 404); mobile menu; student programmes and lessons (KaTeX); teacher lessons and the "Nouvel examen" dialog; every admin page, user tabs and a cancelled confirmation; access denied for a student on `/admin`. A test fails on any JavaScript error in the browser. |

### End-to-end tests (Playwright)

They run against the **running Docker stack** (http://localhost:3000) with the demo accounts, and only open dialogs and cancel them, so they don't change data.

```bash
cd frontend
npx playwright install chromium        # once
npm run e2e                            # or, with the Chrome installed on the machine:
PW_CHANNEL=chrome npm run e2e          # (PowerShell: $env:PW_CHANNEL='chrome'; npm run e2e)
npm run e2e:report                     # HTML report; full-page screenshots are in test-results/
```

`E2E_BASE_URL=http://localhost:5173` runs them against `npm run dev` instead.

### Languages (French, English, Arabic)

The interface is translated with **i18next / react-i18next** (frontend only; lesson content and API messages are not translated).

- Files: `frontend/src/i18n/locales/{fr,en,ar}/{common,public,account,student,teacher,admin}.json`. French is the default and the
  fallback; `t('…')` keys are type-checked against the French files, and `locales.test.ts` fails if English or Arabic is missing a key.
- In components: `const { t } = useTranslation(['student', 'common'])`, then `t('lesson.markRead')` or `t('common:buttons.save')`.
  Labels of enums, dates, prices and plurals come from `utils/format.ts` (`levelLabel`, `countLabel`, `formatDate`…).
- `LanguageSwitcher` (header of the public site and of the dashboards) changes the language without reloading and stores it in
  `localStorage` (`mathacademy.language`). `<html lang dir>` follow it: Arabic is right to left.
- RTL: use logical Tailwind classes (`ms-`, `pe-`, `start-`, `text-start`, `border-s`…), never `ml-`/`right-`…; add
  `rtl:-scale-x-100` to directional icons. Formulas (KaTeX) always stay left to right.
- To add a text: add the key to the three JSON files of the namespace, then use it with `t()`.

## 5. Configuration 

All settings come from environment variables (see `.env.example`). The important ones:

| Variable | Purpose |
|---|---|
| `KC_PUBLIC_URL` | Public Keycloak URL. Must equal the token `iss` prefix. |
| `KC_BACKEND_CLIENT_SECRET` | Secret of the `math-academy-backend` service-account client (substituted into the realm import) |
| `FRONTEND_URL` | Allowed redirect / web origin in Keycloak |
| `FILE_URL_SECRET` | HMAC key for signed file URLs (≥ 32 chars) |
| `CORS_ALLOWED_ORIGINS` | Only needed when the SPA and API are on different origins |
| `SMTP_*` | Mail server used by Keycloak |
| `STORAGE_TYPE` | `s3` (MinIO, Docker default) or `local` (backend volume) |
| `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` | MinIO admin login, also used by the API |
| `S3_PUBLIC_URL` | MinIO URL as seen by the browser. Pre-signed file links point here. |

Spring profiles: `dev` adds demo data and Swagger. `prod` has neither.

## 6. Production

Step-by-step guide for a VPS (HTTPS with Caddy, settings, first admin, updates, backups): [docs/DEPLOY.md](docs/DEPLOY.md).

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Before going live:

1. Put a TLS reverse proxy (Caddy, Traefik or Nginx) in front of ports 3000 and 8080. Set `KC_PUBLIC_URL`, `FRONTEND_URL` and `VITE_KEYCLOAK_URL` to the https URLs.
2. Replace every `change-me` value in `.env` and set a real SMTP server.
3. Remove the demo users from the realm file, or delete them in the Keycloak console after the first import. The realm file is imported only when the realm does not exist yet.
4. Put MinIO behind the TLS proxy too, set `S3_PUBLIC_URL` to its https URL, and give the API its own MinIO user instead of the root keys.
5. Back up the `pgdata` and `miniodata` volumes (and `storage` if `STORAGE_TYPE=local`).

## 7. Project structure

```
math-academy/
├── docker-compose.yml / .override.yml (dev) / .prod.yml
├── .env.example
├── docs/ARCHITECTURE.md            architecture + ER diagram
├── infra/postgres/                 creates the keycloak DB
├── keycloak/realm-math-academy.json
├── backend/src/main/java/com/mathacademy/
│   ├── config/      AcademyProperties, JPA auditing, OpenAPI
│   ├── security/    SecurityConfig, Keycloak JWT converter, AuthenticatedUser
│   ├── controller/  Public, Me, Course, Lesson, Resource, Subscription, Student, Teacher, Admin, File, Notification
│   ├── service/     business logic, AccessControlService, KeycloakAdminService, storage/ (StorageService, Local, S3, SignedUrl)
│   ├── repository/  Spring Data JPA (+ Specifications for search)
│   ├── entity/      UserProfile, Category, Course, Lesson, Resource, Exercise, Subscription, StudentProgress, Notification, ContactMessage
│   ├── dto/  mapper/  exception/  enums/
│   └── resources/db/migration (Flyway) + db/devdata (demo)
└── frontend/src/
    ├── auth/        keycloak.ts, AuthProvider, RequireRole
    ├── services/    axios instance + API modules
    ├── hooks/       React Query hooks
    ├── components/  UI kit (modal, confirm, toast, form fields…) + domain components
    ├── layouts/     PublicLayout, DashboardLayout (role-based sidebar)
    ├── pages/       public / student / teacher / admin / shared
    ├── routes/      AppRoutes (code-split dashboards)
    ├── types/  utils/  test/
```

## 8. File storage (MinIO)

Teachers upload lesson files in **Teacher → course → lesson → Resources → Upload file**:

| Type | Formats | Max size |
|---|---|---|
| PDF | `.pdf` | 50 MB |
| Image | `.png`, `.jpg`, `.webp`, `.gif` | 5 MB |
| Video | `.mp4`, `.webm`, `.ogg` | 200 MB (`MAX_UPLOAD_SIZE`) |
| Document | Word, PowerPoint, Excel, `.txt`, `.zip` | 50 MB |

The API checks the file type and size, then stores the file in the private MinIO bucket `math-academy` under `courses/<courseId>/lessons/<lessonId>/<yyyy>/<mm>/<uuid>.<ext>`. Only that key is saved in PostgreSQL.

To open a file, the SPA calls `GET /api/resources/{id}/access-url`. The API checks the enrolment and returns an S3 pre-signed URL (valid `FILE_URL_TTL_SECONDS`), which the browser loads straight from MinIO. Video seeking works because MinIO supports range requests. Course thumbnails are read by the API and served from `/api/public/courses/{id}/thumbnail`.

`StorageService` has two implementations, chosen by `STORAGE_TYPE`: `S3StorageService` (`s3`, any S3-compatible store) and `LocalFileStorageService` (`local`, files on the `storage` volume served through HMAC-signed `/api/public/files` URLs). The API creates the bucket on startup when it is missing (`S3_CREATE_BUCKET`). Files are not copied when you switch.

## 9. Troubleshooting

| Symptom | Fix |
|---|---|
| API returns 401 for every call | `KC_PUBLIC_URL` must match the URL the browser uses for Keycloak (the token `iss`) |
| Realm changes are ignored | The import runs only once. Reset with `docker compose down -v` (wipes data). |
| New TEACHER role not visible | Profile → *Refresh my access*, or sign out and in again |
| `init-keycloak-db.sh` fails on Windows | The file must use LF line endings (enforced by `.gitattributes`) |
| Flyway complains after switching dev → prod on the same DB | Demo migration `V100` exists only in dev. Use a fresh database for prod. |
