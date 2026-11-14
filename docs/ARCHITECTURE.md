# Math Academy — Architecture

## 1. Components

```mermaid
flowchart LR
    subgraph Browser
      SPA["React SPA<br/>Vite + TS + Tailwind<br/>keycloak-js (PKCE)"]
    end
    KC["Keycloak 26<br/>realm: math-academy<br/>roles: ADMIN / TEACHER / STUDENT"]
    API["Spring Boot 3.5 API<br/>OAuth2 Resource Server<br/>JPA + Flyway"]
    PG[("PostgreSQL 16<br/>db: keycloak<br/>db: mathacademy")]
    FS[("MinIO (S3)<br/>bucket: math-academy<br/>via StorageService")]
    MAIL["Mailpit (dev SMTP)<br/>verification & reset emails"]

    SPA -- "1. login / register / reset (hosted pages)" --> KC
    KC -- "2. access token (JWT, aud=math-academy-backend)" --> SPA
    SPA -- "3. REST + Bearer JWT" --> API
    API -- "JWKS (signature check)" --> KC
    API -- "Admin REST API (service account):<br/>assign TEACHER/ADMIN, enable/disable users" --> KC
    API --> PG
    KC --> PG
    API -- "upload / read" --> FS
    SPA -- "pre-signed GET (files)" --> FS
    KC --> MAIL
```

### Responsibilities

| Component | Owns |
|---|---|
| **Keycloak** | Registration, login, logout, password reset, email verification, passwords, roles, JWT issuance. New users get `STUDENT` via the realm default role. |
| **Spring Boot API** | All academy business logic: courses, lessons, resources, exercises, subscriptions, progress, notifications. Validates every JWT and enforces every permission (URL rules + `@PreAuthorize` + ownership checks in services). |
| **React SPA** | UI only. Role checks in the UI are cosmetic; the API is the source of truth. |
| **StorageService** | Abstraction over file storage. `S3StorageService` (MinIO, the Docker default) or `LocalFileStorageService`, chosen by `academy.storage.type` (`s3` / `local`). Only the storage *key* is saved in PostgreSQL. |

### Key flows

1. **Student registration** → Keycloak hosted page → verification email (Mailpit in dev) → first API call creates the `UserProfile` row from the JWT (`sub`, email, names).
2. **Teacher / admin approval** → a signed-in user submits a role request (`POST /api/me/role-request`) → admin approves in the dashboard → API calls the Keycloak Admin REST API with its service account to assign the realm role → the user's next token carries it.
3. **Protected files** → client asks `GET /api/resources/{id}/access-url` (enrolment checked) → API returns a short-lived S3 pre-signed URL → `<video>`/`<iframe>`/`<img>` loads it straight from MinIO without a Bearer header. With `local` storage the API returns an HMAC-signed `/api/public/files` URL instead.
4. **Subscriptions** → free course ⇒ `ACTIVE` immediately; paid course ⇒ `PENDING` until an admin activates it (no payment processing). Completing all lessons ⇒ `COMPLETED`. Cancellation allowed while `PENDING`, or `ACTIVE` with progress below `academy.subscription.cancel-max-progress` (default 50 %). Duplicate open subscriptions are blocked in the service **and** by a partial unique index.

## 2. ER diagram

```mermaid
erDiagram
    USER_PROFILE ||--o{ COURSE : "teaches"
    USER_PROFILE ||--o{ SUBSCRIPTION : "subscribes"
    USER_PROFILE ||--o{ STUDENT_PROGRESS : "tracks"
    USER_PROFILE ||--o{ NOTIFICATION : "receives"
    CATEGORY ||--o{ COURSE : "groups"
    COURSE ||--o{ LESSON : "contains"
    COURSE ||--o{ SUBSCRIPTION : "has"
    LESSON ||--o{ RESOURCE : "has"
    LESSON ||--o{ EXERCISE : "has"
    LESSON ||--o{ STUDENT_PROGRESS : "completed in"

    USER_PROFILE {
        bigint id PK
        varchar keycloak_id UK "JWT sub"
        varchar email
        varchar first_name
        varchar last_name
        varchar phone
        text bio
        varchar role "ADMIN|TEACHER|STUDENT"
        varchar status "ACTIVE|SUSPENDED"
        varchar requested_role "TEACHER|ADMIN|null"
        varchar role_request_status "NONE|PENDING|APPROVED|REJECTED"
        text role_request_message
        timestamptz last_login_at
        audit_fields audit
    }
    CATEGORY {
        bigint id PK
        varchar name UK
        varchar slug UK
        text description
        audit_fields audit
    }
    COURSE {
        bigint id PK
        varchar title
        text description
        bigint category_id FK
        bigint teacher_id FK
        varchar level "PRIMARY..UNIVERSITY"
        varchar thumbnail_key
        numeric price "nullable = free"
        int duration_hours
        varchar status "DRAFT|PUBLISHED|ARCHIVED"
        boolean featured
        audit_fields audit "created_at = creation date"
    }
    LESSON {
        bigint id PK
        bigint course_id FK
        varchar title
        text description
        int position "order"
        int duration_minutes
        varchar video_url "external video (optional)"
        audit_fields audit
    }
    RESOURCE {
        bigint id PK
        bigint lesson_id FK
        varchar title
        varchar type "PDF|VIDEO|DOCUMENT|IMAGE|LINK"
        varchar storage_key "null for LINK"
        varchar external_url
        varchar original_filename
        varchar content_type
        bigint size_bytes
        audit_fields audit
    }
    EXERCISE {
        bigint id PK
        bigint lesson_id FK
        varchar title
        text statement
        text solution
        varchar difficulty "EASY|MEDIUM|HARD"
        int position
        audit_fields audit
    }
    SUBSCRIPTION {
        bigint id PK
        bigint student_id FK
        bigint course_id FK
        varchar status "PENDING|ACTIVE|CANCELLED|COMPLETED"
        timestamptz activated_at
        timestamptz cancelled_at
        timestamptz completed_at
        audit_fields audit
    }
    STUDENT_PROGRESS {
        bigint id PK
        bigint student_id FK
        bigint lesson_id FK
        bigint course_id FK
        boolean completed
        timestamptz completed_at
        timestamptz last_accessed_at
        audit_fields audit
    }
    NOTIFICATION {
        bigint id PK
        bigint recipient_id FK
        varchar type "INFO|SUBSCRIPTION|COURSE|ACCOUNT|SYSTEM"
        varchar title
        text message
        varchar link
        boolean is_read
        audit_fields audit
    }
```

`audit_fields` = `created_at`, `updated_at`, `created_by`, `updated_by` (Keycloak `sub`), filled by Spring Data JPA auditing.
A `contact_message` table (public contact form) also exists and is not linked to other entities.

### Constraints and indexes (Flyway `V1__init_schema.sql`)

| Rule | Implementation |
|---|---|
| One profile per Keycloak user | `UNIQUE (keycloak_id)` |
| No duplicate open subscription | partial unique index on `(student_id, course_id) WHERE status IN ('PENDING','ACTIVE')` |
| One progress row per student/lesson | `UNIQUE (student_id, lesson_id)` |
| Catalog filtering | indexes on `course(status)`, `course(category_id)`, `course(teacher_id)`, `course(level)` |
| Ordered lessons | index on `lesson(course_id, position)` |
| Cascades | deleting a course deletes its lessons → resources/exercises/progress (`ON DELETE CASCADE`); subscriptions block course deletion (archive instead) |

## 3. Security model

| Layer | Mechanism |
|---|---|
| Token | RS256 JWT validated against Keycloak JWKS; issuer and audience (`math-academy-backend`) checked |
| Roles | `realm_access.roles` → `ROLE_ADMIN`, `ROLE_TEACHER`, `ROLE_STUDENT` (`KeycloakJwtAuthenticationConverter`) |
| URL rules | `/api/public/**` open; `/api/admin/**` ADMIN; `/api/teacher/**` TEACHER or ADMIN; `/api/student/**` STUDENT; everything else authenticated |
| Method rules | `@PreAuthorize` on every mutating service entry point |
| Ownership | services check that a teacher owns the course (admins bypass) and that a student has an ACTIVE/COMPLETED subscription before returning content or file URLs |
| Suspended accounts | `SUSPENDED` profiles are rejected (403) and also disabled in Keycloak |
| Files | never public; served through HMAC-signed URLs that expire (default 10 min) |
| Input | Bean Validation on all DTOs; `GlobalExceptionHandler` returns RFC 7807 `ProblemDetail` |

## 4. API map

| Prefix | Who | Main endpoints |
|---|---|---|
| `/api/public` | anyone | `GET courses`, `GET courses/{id}`, `GET categories`, `GET teachers`, `GET stats`, `POST contact`, `GET courses/{id}/thumbnail`, `GET files?…` (signed) |
| `/api/me` | signed in | `GET`, `PUT`, `POST role-request` |
| `/api/notifications` | signed in | list, unread count, mark read |
| `/api/courses` | teacher/admin write; enrolled read | `POST`, `PUT /{id}`, `PATCH /{id}/status`, `DELETE /{id}`, `POST /{id}/thumbnail`, `GET /{id}/content` |
| `/api/lessons` | owner write; enrolled read | `POST`, `GET/PUT/DELETE /{id}`, `POST /{id}/complete`, exercises CRUD |
| `/api/resources` | owner write; enrolled read | `POST /lessons/{lessonId}` (upload), `POST /lessons/{lessonId}/link`, `DELETE /{id}`, `GET /{id}/access-url` |
| `/api/subscriptions` | student | `POST`, `GET /mine`, `POST /{id}/cancel` |
| `/api/student` | student | `GET dashboard` |
| `/api/teacher` | teacher | `GET dashboard`, `GET courses`, `GET courses/{id}/enrollments`, `GET enrollments` |
| `/api/admin` | admin | `GET stats`, users, role requests, courses, subscriptions, categories, contact messages |

Interactive docs: `http://localhost:8081/swagger-ui.html` (dev profile).
