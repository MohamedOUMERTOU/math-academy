# Math Academy v2 — Curriculum redesign (architecture proposal)

Status: **approved 2026-11-09, in progress.**

| Phase | Scope | State |
|---|---|---|
| 1 | Backend core: schema, curriculum admin, assignments, versioned content + review, resources, enrollment, learning, progress, audit, settings | **Done** (24 tests passing) |
| 2 | Backend exercises and quizzes (`V2` migration) | **Done** (31 backend tests passing) |
| 4 | Moroccan levels + filières, past national / regional exams, French interface (`V3` migration) | **Done** (32 backend + 24 frontend tests passing) |
| 3 | Frontend rewrite (dashboards, curriculum editor, lesson editor with KaTeX, lesson viewer, exercises, quizzes, corrections, reviews, settings, audit) | **Done** (23 frontend tests passing) |

Requirements source: the "MathShare" master prompt. The product keeps the name **Math Academy**.

| Diagram | Source | Image |
|---|---|---|
| Use cases | [use-cases.puml](use-cases.puml) | [use-cases.png](use-cases.png) |
| Class diagram (domain + services) | [class-diagram.puml](class-diagram.puml) | [class-diagram.png](class-diagram.png) |
| Database relationship model | [er-diagram.puml](er-diagram.puml) | [er-diagram.png](er-diagram.png) |

Re-render after editing:

```bash
docker run --rm -i -e PLANTUML_LIMIT_SIZE=16384 plantuml/plantuml:1.2025.2 -pipe -tpng < er-diagram.puml > er-diagram.png
```

---

## 1. Decisions

| # | Decision | Source |
|---|---|---|
| D1 | **Keycloak stays** the identity provider. No `/api/auth`, no password code, no `users/roles/user_roles` tables. | User, 2026-11-09 |
| D2 | Enrollment in a curriculum needs **admin approval**: `PENDING` → `ACTIVE` or `REJECTED`. | User |
| D3 | **Exactly one teacher per lesson**. That teacher owns all of the lesson's content, exercises and quizzes. | User |
| D4 | Product name stays **Math Academy**. | User |
| D5 | Only demo data exists, so the schema is **rewritten** (new V1) instead of converted. The dev database volume is reset once. | User |
| D9 | Keep teacher role requests, curriculum price (informational), contact messages and notifications. | User |
| D10 | Follow the Moroccan school system: levels (Primaire, Collège, Tronc commun, 1ère Bac, 2ème Bac, Supérieur) and filières (`Stream` enum, validated per level) on each curriculum; catalog browsable by level → filière, like scola.ma. | User, 2026-11-10 |
| D11 | Past exams (`exam` table): national / regional, year, session (normale / rattrapage), paper PDF, solution PDF and/or video. Added by teachers of the curriculum, published after review; the list is public, the files need an ACTIVE / COMPLETED enrollment. No exam papers are seeded: teachers upload real ones. | User, 2026-11-10 |
| D12 | French interface: frontend, API error messages, notifications, validation messages (default JVM locale `fr_FR`), demo data and Keycloak's default locale. | User, 2026-11-10 |
| D6 | Lesson text is **Markdown + KaTeX** (`$…$`, `$$…$$`), rendered with `react-markdown` + `remark-math` + `rehype-katex`. | Proposed |
| D7 | Math expression answers are checked by **numeric equivalence**: both expressions are evaluated at random points with `exp4j`. This is lightweight and has no computer-algebra dependency. | Proposed |
| D8 | UI components come from shadcn/ui (Radix + Tailwind, files in `frontend/src/components/ui/`, lowercase names); app wrappers (Modal, ConfirmDialog, FormField, useToast…) keep their props on top of them. Theme tokens are mapped to the Math Academy palette in `index.css`. | Done |

How the spec's terms map to Keycloak:

| Spec | Math Academy |
|---|---|
| `users` | `user_profile`, linked by `keycloak_id` = JWT `sub` |
| `roles`, `user_roles` | Keycloak realm roles `ADMIN`, `TEACHER` and `STUDENT`, read from the JWT. `user_profile.role` is a cached copy for queries. |
| Module 1 (register, login, password) | Keycloak hosted pages, already done |
| Manage users and roles | `KeycloakAdminService` (Admin REST API, service account), already done |

## 2. System architecture

The infrastructure is unchanged. These pieces already run in Docker Compose:

```
Browser (React SPA, keycloak-js PKCE)
   │  login / register / reset ───────────────► Keycloak 26  (realm math-academy)
   │  REST + Bearer JWT ──► Nginx ──► Spring Boot API ──► PostgreSQL 16
   │                                     │  └─ Keycloak Admin API (roles, users)
   │                                     └─► MinIO (private bucket, putObject)
   └─ pre-signed GET (PDF / video / image) ──────────► MinIO
```

**Backend layers.** The existing conventions continue:
- **Controllers:** HTTP and DTOs only, no business logic.
- **Services:** use cases, transactions and `@PreAuthorize` role checks.
- **`AccessPolicy`:** ownership, assignment and enrollment checks. It grows out of today's `AccessControlService`.
- **Repositories:** Spring Data JPA.
- **Entities**, plus Flyway migrations, a central `GlobalExceptionHandler`, and `AuditService` called from services.

**Backend packages:** the existing layer packages stay (`controller`, `service`, `entity`, `repository`, `dto`, `mapper`, `enums`), to keep the project's conventions. The new rule classes are `AccessPolicy` (ownership, assignment, enrollment) and `AuditService`.

## 3. Curriculum and permissions

```
Curriculum ─┬─ Category ─┬─ Chapter ─┬─ Lesson ─┬─ LessonContent (versions) ─── Resource
            │            │           │          ├─ Exercise ── Question ── Option
            │            │           │          ├─ Quiz ────── Question ── Option
            │            │           │          └─ TeacherAssignment (1 current)
```

- **Only admins** create, edit, move, reorder, activate, deactivate or soft-delete curricula, categories, chapters and lessons. This is enforced with `@PreAuthorize("hasRole('ADMIN')")` on every `CurriculumService` write.
- **Visibility to students:** an element is visible only if it and **all of its parents** are active, not deleted, and the curriculum is `PUBLISHED`.
- **Ordering:** `position` within each parent. Reordering uses one `PUT /…/order` endpoint that takes the full ordered list of ids, all in one transaction.
- **Soft delete:** `deleted_at` on the four structure tables, `exercise` and `quiz`. A curriculum with active enrollments can be archived but not deleted.

### Role and permission matrix

| Action | Admin | Teacher | Student |
|---|---|---|---|
| Manage curricula, categories, chapters, lessons, order | ✅ | ❌ | ❌ |
| Assign or revoke the teacher of a lesson | ✅ | ❌ | ❌ |
| View assigned lessons | ✅ (all) | ✅ own | ❌ |
| Edit lesson content, resources, exercises, quizzes | ✅ | ✅ **assigned lesson only** | ❌ |
| Submit for publication | — | ✅ | ❌ |
| Publish directly | ✅ | ✅ only if `content.approval-required=false` | ❌ |
| Approve or reject submitted content | ✅ | ❌ | ❌ |
| Correct open answers (TEXT) | ✅ | ✅ own lessons | ❌ |
| Browse published curricula (outline) | ✅ | ✅ | ✅ (+ visitors) |
| Request enrollment | ❌ | ❌ | ✅ |
| Approve or reject enrollment | ✅ | ❌ | ❌ |
| Study published content, download resources | ✅ | ✅ own lessons | ✅ **ACTIVE enrollment only** |
| Solve exercises, take quizzes | ❌ | ❌ | ✅ ACTIVE enrollment |
| See own results and progress | — | — | ✅ |
| Platform settings, audit log, statistics | ✅ | ❌ | ❌ |
| Manage users and roles (Keycloak) | ✅ | ❌ | ❌ |

Rules from the spec (§5) and where they are enforced:
1. **Structure is admin-only:** `CurriculumService` and `AssignmentService` writes require `ADMIN`.
2. **Teachers edit assigned lessons only:** `AccessPolicy.assertAssignedTeacher(lesson)` looks up the *current* `teacher_assignment` for the lesson and compares its teacher with the logged-in `UserProfile`. Every content, exercise and quiz write calls it.
3. and 4. **Students need an ACTIVE enrollment and see published items only:** `assertCanStudy(lesson)` checks for an `ACTIVE` enrollment in the lesson's curriculum, that the lesson is visible, and only ever loads `PUBLISHED` rows.
5. and 6. **No trusting client-supplied ids:** teacher and student identity always comes from `CurrentUserService.require()` (the JWT). Request bodies never carry `teacherId`, `studentId` or `authorId`. Revoking an assignment removes editing rights immediately.
7. **Ownership in services:** all of the above lives in services, not controllers.
8. **Files:** the existing MIME whitelist and size limits, a private MinIO bucket, and 10-minute pre-signed URLs.
9. **Audit:** see §7.

## 4. Content publication workflow

States: `DRAFT → PENDING → PUBLISHED | REJECTED`, plus **`ARCHIVED`**. This is one state beyond the spec: it marks a published version that a newer one replaced, so the version history is kept.

```
             save
   ┌──────────────┐
   ▼              │
 DRAFT ──submit──► PENDING ──approve──► PUBLISHED ──(newer version published)──► ARCHIVED
   ▲                  │
   │               reject (comment)
   └── edit ── REJECTED
```

- The platform setting `content.approval-required` (table `platform_setting`, editable by admins) decides the path:
  - `true`: submitting moves the item to `PENDING`, and an admin approves it.
  - `false`: submitting publishes it straight away. The submission is still recorded in `content_review`, marked as an automatic approval.
- **Lesson content is versioned:**
  - Each lesson has at most **one published version** and **one working version** (`DRAFT`, `PENDING` or `REJECTED`), enforced by partial unique indexes.
  - Editing a published lesson creates version *n+1* as a `DRAFT` copy, so students keep seeing version *n* until *n+1* is published.
  - Resources belong to a content version. Copying a version copies the resource rows, which keep the same MinIO keys. A file is deleted from MinIO only when no remaining row references its key.
- **Exercises and quizzes** follow the same states without versioning. Once one has attempts, its questions are **locked** (`isLocked()`). To change it, the teacher archives it and creates a new one, so past results stay consistent.
- Students only ever read `PUBLISHED` rows.

## 5. Exercises and quizzes

| Question type | Exercise | Quiz | Graded by |
|---|---|---|---|
| MULTIPLE_CHOICE (one or more correct) | ✅ | ✅ | `ChoiceGrader`: the selected set must equal the correct set |
| TRUE_FALSE (stored as 2 options) | ✅ | ✅ | `ChoiceGrader` |
| NUMERIC | ✅ | ✅ | `NumericGrader`: \|answer − expected\| ≤ tolerance |
| EXPRESSION | ✅ | ✅ | `ExpressionGrader`: compares the two expressions at 10 random points (D7) |
| TEXT | ✅ | ❌ | Manual: the teacher writes an `exercise_correction` |

- **Exercises:** unlimited attempts. The score is the sum of automatic points plus manual corrections. An attempt becomes `GRADED` once every TEXT answer has been corrected.
- **Quizzes:** these are timed and must score automatically, so open text is not allowed (spec §7, Module 8).
  - The server sets `deadline_at`. A submission after the deadline plus 30 seconds of grace marks the attempt `EXPIRED` and scores only the saved answers.
  - `max_attempts` is enforced by a unique index on (`quiz_id`, `student_id`, `attempt_number`) and checked in the service.
  - `show_answers` controls when correct answers and explanations are shown.
- The client never receives `correct`, `expected_*` or `explanation` before results are allowed. Student-facing DTOs leave those fields out.

## 6. Progress

- `lesson_progress` holds one row per (student, lesson): `IN_PROGRESS` when the lesson is first opened, `COMPLETED` when the student marks it done.
- Chapter and curriculum progress is **calculated, not stored**: completed visible lessons ÷ visible lessons, in one query per curriculum. Nothing to keep in sync.
- Quiz statistics come from `quiz_attempt` (best score per quiz), and exercise statistics from `exercise_attempt`.
- When every visible lesson is completed, the enrollment becomes `COMPLETED`.

## 7. Audit log

`AuditService.record(action, entityType, entityId, details)` runs in the same transaction as the change. The actor is taken from the JWT. Actions recorded:

- curriculum, category, chapter and lesson create, update, reorder, activate, deactivate and delete
- teacher assign and revoke
- content submit, approve, reject and publish
- enrollment approve and reject
- role and user-status changes
- platform setting changes

`details` (jsonb) stores the changed fields. The table is insert-only, with no update or delete endpoint. Admins view it in a filterable, paged list.

## 8. Database

The full model is in [er-diagram.png](er-diagram.png). Conventions:
- **Ids:** `bigint` identity.
- **Audit columns:** `created_at`, `updated_at`, `created_by` and `updated_by` on every table, through the existing `Auditable` base class.
- **Statuses:** `varchar` + `CHECK`, mapped to Java enums.
- **Money:** `numeric`.
- **Timestamps:** `timestamptz`, in UTC.
- **Foreign keys:** structure children `ON DELETE RESTRICT` (deletion is soft); attempts, answers and options `ON DELETE CASCADE` from their parent.
- **Main indexes:**
  - every FK column
  - `(parent_id, position)` on category, chapter and lesson
  - `lesson_content (lesson_id, status)`
  - `enrollment (curriculum_id, status)`
  - `quiz_attempt (student_id, quiz_id)`
  - `audit_log (entity_type, entity_id)` and `audit_log (occurred_at DESC)`
  - `notification (recipient_id, is_read, created_at DESC)`

**Migration plan (D5).** The database holds only demo rows (3 users, 5 courses, 11 lessons), so:
1. Replace `V1__init_schema.sql` (and delete `V2__reference_categories.sql`) with the model above, and rewrite the demo data in `db/devdata/V100__demo_data.sql`. Exercises and quizzes arrive in Phase 2 as `V2`.
2. Reset the dev database once: `docker compose down` + `docker volume rm math-academy_pgdata`. Keycloak's data is in the same volume, so the realm is re-imported from `realm-math-academy.json`, demo users included. The MinIO bucket is already empty.
3. From then on, every change is a new numbered migration.

If a real database exists before this work starts, step 1 becomes a conversion migration instead: each course becomes a curriculum with one category and one chapter, its teacher is assigned to all its lessons, descriptions become published content version 1, and subscriptions become enrollments.

## 9. REST API

| Base path | Who | Endpoints |
|---|---|---|
| `/api/public` | anyone | `GET /curricula` (search, level, paging), `/curricula/featured`, `/curricula/{id}` (outline, no content), `/curricula/{id}/thumbnail`, `/teachers`, `/stats`; `POST /contact` |
| `/api/admin/curricula` | ADMIN | `GET` (search), `POST`, `GET /{id}` (full tree with teachers and content status), `PUT /{id}`, `PATCH /{id}/status`, `DELETE /{id}`, `POST /{id}/thumbnail`, `POST /{id}/categories`, `PUT /{id}/categories/order` |
| `/api/admin/categories/{id}` | ADMIN | `PUT`, `PATCH /active`, `DELETE`, `POST /chapters`, `PUT /chapters/order` |
| `/api/admin/chapters/{id}` | ADMIN | `PUT`, `PATCH /active`, `DELETE`, `POST /lessons`, `PUT /lessons/order` |
| `/api/admin/lessons/{id}` | ADMIN | `PUT`, `PATCH /active`, `DELETE`, `PUT /teacher` (assign), `DELETE /teacher` (revoke) |
| `/api/admin` | ADMIN | `GET /reviews`, `GET /contents/{id}`, `POST /contents/{id}/approve`, `POST /contents/{id}/reject`; `GET /enrollments`, `PATCH /enrollments/{id}/status`; `GET /settings`, `PUT /settings/{key}`; `GET /audit`; `GET /stats`; users, role requests and contact messages as before |
| `/api/teacher` | TEACHER (+ADMIN) | `GET /dashboard`, `GET /lessons` (assigned), `GET /lessons/{id}` (workspace), `PUT /lessons/{id}/draft`, `POST /lessons/{id}/submit`, `POST /lessons/{id}/withdraw`, `GET /lessons/{id}/versions`, `POST /lessons/{id}/resources` (multipart), `POST /lessons/{id}/resources/link`, `DELETE /resources/{id}` |
| `/api/enrollments` | STUDENT | `POST` (request), `GET /mine`, `POST /{id}/cancel` |
| `/api/learning` | enrolled / assigned / admin | `GET /curricula/{id}` (outline + progress), `GET /lessons/{id}` (published content + navigation), `POST /lessons/{id}/complete` (STUDENT) |
| `/api/resources/{id}/access-url` | enrolled / assigned / admin | pre-signed MinIO URL |
| `/api/student/dashboard`, `/api/me`, `/api/notifications` | as before | |
| `/api/teacher` (exercises, quizzes) | TEACHER (+ADMIN) | `POST /lessons/{id}/exercises`, `PUT/DELETE /exercises/{id}`, `POST /exercises/{id}/submit`, `…/withdraw`; same for `/quizzes`; `GET /corrections`, `GET /exercise-attempts/{id}`, `PUT /exercise-attempts/{id}/questions/{q}/correction`, `GET /quiz-attempts/{id}` |
| `/api/learning` (exercises, quizzes) | enrolled students | `GET /exercises/{id}`, `POST /exercises/{id}/attempts`, `GET /exercise-attempts/{id}`, `POST /quizzes/{id}/attempts` (start / resume), `POST /quiz-attempts/{id}/submit`, `GET /quiz-attempts/{id}`, `GET /results` |
| `/api/admin` (exercises, quizzes) | ADMIN | `GET /exercises/{id}`, `POST /exercises/{id}/approve`, `…/reject`; same for `/quizzes`; `GET /reviews` lists all three kinds |

All list endpoints use the existing `PageResponse` (page, size, sort, filters). Errors use the existing `ProblemDetail` format.

## 10. Roadmap

Each step ends with passing tests and a working app:

1. Schema + entities + seed data (§8)
2. Admin curriculum management + ordering + activation + audit
3. Teacher assignment + "my lessons"
4. Lesson content editor (Markdown + KaTeX preview), versioning, resources, publication workflow, admin review queue
5. Enrollment request and admin approval
6. Lesson viewer (student), lesson-to-lesson navigation, progress
7. Exercises (all 5 types, automatic and manual grading)
8. Quizzes (timer, attempts, scoring, answer visibility)
9. Dashboards and statistics (admin, teacher, student)
10. Integration tests for every authorization rule in §3, plus the Docker production check

## 11. What was kept, changed or dropped from the spec

- **Kept:** every functional requirement in spec §§2–10.
- **Changed:**
  - Module 1 is delegated to Keycloak (D1).
  - The spec's table names `course_structure`, `course_category`, `course_chapter` and `course_lesson` become `curriculum`, `category`, `chapter` and `lesson`, the same terms the UI uses.
  - `course_resource` becomes `resource`, attached to a content version.
- **Added:**
  - `ARCHIVED` status, needed for version history.
  - `platform_setting`, for the configurable approval workflow.
  - `notification`, kept from today's app.
- **Not built:** TEXT questions in quizzes, because quizzes must be scored automatically.
- **Dropped from today's app:** teacher-created courses, which conflict with the admin-only structure, and the global category list (categories now live inside a curriculum).
- **Kept from today's app (D9):** teacher role requests, a price shown on each curriculum (enrollment still needs admin approval, no payment processing), contact messages and notifications.
