# Presentation assets

Screenshots and the demo video used in the main [README](../../README.md). Everything was captured from the **real
application** running locally with Docker Compose (`dev` profile), using the development demo data: the users
(*Amina Admin*, *Youssef Bennani*, *Sara Alaoui*) and programmes are fictitious and come from `backend/src/main/resources/db/devdata`.
No production URL, credential or personal data appears in them.

## Screenshots — `screenshots/`

Captured with Playwright driving Chrome, 1440×900, French interface.

| File | Screen |
|---|---|
| `01-home.png` | Public home page |
| `02-catalog.png` | Programme catalog |
| `03-programme-public.png` | Public programme page |
| `04-national-exams-public.png` | National exams tab (empty state: the demo data contains no exam paper) |
| `05-login.png` | Keycloak login page |
| `06-admin-dashboard.png` | Administrator dashboard |
| `07-admin-curricula.png` | Programme list (teacher and enrollment rule per programme) |
| `08-admin-curriculum-semesters.png` | Programme editor: semesters, modules, chapters, courses, lessons (full page) |
| `09-admin-reviews.png` | Content reviews |
| `10-admin-enrollments.png` | Enrollments |
| `11-teacher-dashboard.png` | Teacher dashboard |
| `12-teacher-programmes.png` | Teacher: my programmes |
| `13-teacher-chapter-quizzes.png` | Teacher: chapter workspace, quizzes tab |
| `14-teacher-lesson-editor.png` | Teacher: lesson editor (full page) |
| `15-teacher-new-exam.png` | Teacher: new exam / contrôle dialog |
| `16-student-dashboard.png` | Student dashboard |
| `17-student-programme-progress.png` | Student: programme and progress |
| `18-lesson-katex.png` | Lesson with KaTeX formulas |
| `19-student-chapter-quizzes.png` | Student: chapter quizzes and exercises |
| `20-exercise.png` | Exercise page |

## Demo video — `demo/math-academy-demo.mp4`

2 min 56 s, 1280×720, H.264, no audio. Recorded with Playwright's video capture (one browser session per role, each
preceded by a short title card), then joined and encoded with ffmpeg. The actions shown are real: the tip written by the
teacher is submitted, approved by the administrator and then visible to the student; the exercise answers are graded by the
API.

## Updating the assets

1. Start the stack: `docker compose up -d --build` (dev profile, demo data).
2. Drive the screens with Playwright (`@playwright/test`, already a dev dependency of `frontend/`), logging in with the
   local demo accounts listed in the main README.
3. Keep the file names above so the README links stay valid, and check every image for personal data before committing.
