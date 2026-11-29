import { test as base, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { expect, expectNoHorizontalOverflow } from './fixtures';

/**
 * Exam practice and lesson questions involve three people, so these tests open one browser context per role
 * (sessions saved by auth.setup.ts). They create their own data and remove it at the end.
 */
const test = base;
const YEAR = '1991'; // a year no real paper of the demo data uses
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');

async function as(browser: Browser, role: 'student' | 'teacher' | 'admin'): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    storageState: `e2e/.auth/${role}.json`,
    baseURL: test.info().project.use.baseURL,
    locale: 'fr-FR',
  });
  return { context, page: await context.newPage() };
}

/** The bearer token the app sends, to call the API directly for set-up and clean-up steps. */
async function bearer(page: Page): Promise<string> {
  const [request] = await Promise.all([
    page.waitForRequest((r) => r.url().includes('/api/') && !!r.headers().authorization),
    page.reload(),
  ]);
  return request.headers().authorization;
}

async function snap(page: Page, name: string) {
  await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });
}

test.describe('entraînement aux examens et questions', () => {
  test('examen : exercices par chapitre, examen blanc chronométré, auto-notation', async ({ browser }) => {
    test.setTimeout(120_000);
    const student = await as(browser, 'student');
    const teacher = await as(browser, 'teacher');
    const admin = await as(browser, 'admin');
    let examId: number | null = null;
    let teacherToken = '';
    try {
      // the programme the demo student follows
      await student.page.goto('/student/enrollments');
      await student.page.getByRole('link', { name: 'Ouvrir' }).first().click();
      await expect(student.page).toHaveURL(/\/student\/curricula\/\d+/);
      const curriculumId = student.page.url().match(/curricula\/(\d+)/)![1];
      const curriculumTitle = (await student.page.getByRole('heading', { level: 1 }).innerText()).trim();

      // ---- teacher: a new exam with its duration, paper and exercises
      await teacher.page.goto('/teacher/exams');
      await expect(teacher.page.getByRole('heading', { level: 1, name: 'Examens et contrôles' })).toBeVisible();
      teacherToken = await bearer(teacher.page);
      // left over from an interrupted run
      const stale = await teacher.page.request.get('/api/teacher/exams', { headers: { Authorization: teacherToken } });
      for (const e of (await stale.json()) as { id: number; year: number }[]) {
        if (String(e.year) === YEAR) await teacher.page.request.delete(`/api/teacher/exams/${e.id}`, { headers: { Authorization: teacherToken } });
      }
      await teacher.page.reload();

      await teacher.page.getByRole('button', { name: 'Nouvel examen' }).click();
      const modal = teacher.page.getByRole('dialog', { name: 'Nouvel examen' });
      const programme = modal.getByLabel('Programme');
      const option = programme.locator('option', { hasText: curriculumTitle }).first();
      test.skip(await option.count() === 0, "l'enseignant de démonstration n'enseigne pas dans le programme de l'élève");
      await programme.selectOption((await option.getAttribute('value'))!);
      await modal.getByLabel('Année').fill(YEAR);
      await modal.getByLabel(/Durée officielle/).fill('120');
      const [created] = await Promise.all([
        teacher.page.waitForResponse((r) => r.url().includes('/exams') && r.request().method() === 'POST'),
        modal.getByRole('button', { name: 'Enregistrer' }).click(),
      ]);
      expect(created.status()).toBe(201);
      examId = (await created.json()).id as number;
      await expect(modal).toBeHidden();

      const card = teacher.page.locator('li', { hasText: `Examen national ${YEAR}` });
      await card.locator('input[type=file]').first().setInputFiles({ name: 'sujet-1991.pdf', mimeType: 'application/pdf', buffer: PDF });
      await expect(card.getByText('sujet-1991.pdf')).toBeVisible();

      await card.getByRole('button', { name: /Exercices \(0\)/ }).click();
      const editor = teacher.page.getByRole('dialog', { name: /Exercices de l.examen/ });
      await editor.getByRole('button', { name: 'Ajouter un exercice' }).click();
      await expect(editor.getByLabel('Titre')).toHaveValue('Exercice 1');
      await editor.getByLabel('Points').fill('4');
      await editor.getByLabel('Chapitre').selectOption({ index: 1 });
      const chapter = (await editor.getByLabel('Chapitre').locator('option:checked').innerText()).split('—').pop()!.trim();
      await editor.getByLabel(/Énoncé/).fill('Calculer $1 + 1$.');
      await editor.getByLabel(/^Solution/).fill('On trouve $2$.');
      await snap(teacher.page, 'enseignant-exercices-examen');
      await editor.getByRole('button', { name: 'Enregistrer' }).click();
      await expect(editor).toBeHidden();
      await expect(card.getByRole('button', { name: /Exercices \(1\)/ })).toBeVisible();

      await card.getByRole('button', { name: 'Soumettre' }).click();
      await expect(card.getByText(/En validation|Publié/).first()).toBeVisible();

      // ---- admin: approves it (through the API; the review screen has its own test)
      await admin.page.goto('/admin/reviews');
      const adminToken = await bearer(admin.page);
      const approved = await admin.page.request.post(`/api/admin/exams/${examId}/approve`, { headers: { Authorization: adminToken } });
      expect([200, 409]).toContain(approved.status()); // 409: published directly because approval is switched off

      // ---- student: exercises with solutions, then the mock exam hides them
      const page = student.page;
      await page.goto(`/student/curricula/${curriculumId}`);
      await page.locator('li', { hasText: `Examen national ${YEAR}` }).getByRole('link', { name: /S.entraîner/ }).click();
      await expect(page.getByRole('heading', { level: 1, name: `Examen national ${YEAR} – session normale` })).toBeVisible();
      await expect(page.locator('.katex').first()).toBeVisible();
      await page.getByRole('button', { name: 'Voir la solution' }).click();
      await expect(page.getByText('On trouve')).toBeVisible();
      await snap(page, 'eleve-examen');

      await page.getByRole('button', { name: /Commencer l.examen blanc/ }).click();
      const timer = page.getByRole('timer');
      await expect(timer).toContainText('Temps restant');
      await expect(timer).toContainText(/1:59:\d\d/);
      await expect(page.getByRole('button', { name: 'Voir la solution' })).toHaveCount(0);
      await expect(page.getByText('On trouve')).toHaveCount(0);
      await expect(page.getByText(/La solution s.affichera à la fin/)).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await snap(page, 'eleve-examen-blanc');
      // the countdown survives a reload: it lives on the server
      await page.reload();
      await expect(page.getByRole('timer')).toContainText(/1:5\d:\d\d/);

      await page.getByRole('button', { name: /J.ai terminé/ }).click();
      const confirm = page.getByRole('alertdialog');
      await confirm.getByRole('button', { name: /J.ai terminé/ }).click();
      await expect(page.getByRole('timer')).toHaveCount(0);
      await page.getByRole('button', { name: 'Voir la solution' }).click();
      await expect(page.getByText('On trouve')).toBeVisible();

      const self = page.locator('section', { hasText: 'Notez-vous' });
      await self.getByRole('spinbutton').fill('3');
      await expect(self.getByText('Total : 3 / 4')).toBeVisible();
      await self.getByRole('button', { name: 'Enregistrer ma note' }).click();
      await expect(page.locator('section', { hasText: 'Mes examens blancs' }).getByText('3 / 4')).toBeVisible();
      await snap(page, 'eleve-examen-note');

      // ---- revision chapter by chapter
      await page.goto(`/student/curricula/${curriculumId}`);
      await page.getByRole('link', { name: 'Réviser par chapitre' }).click();
      await expect(page.getByRole('heading', { level: 1, name: /Exercices d.examens par chapitre/ })).toBeVisible();
      await page.getByLabel('Chapitre').selectOption({ label: chapter });
      await expect(page).toHaveURL(/chapter=\d+/);
      await expect(page.getByRole('heading', { level: 3, name: 'Exercice 1' })).toBeVisible();
      await expect(page.getByText('1 exercice', { exact: true })).toBeVisible();
      await snap(page, 'eleve-revision-chapitre');
    } finally {
      if (examId != null && teacherToken) {
        // a published exam is editable again once deleted by its teacher
        await teacher.page.request.post(`/api/teacher/exams/${examId}/withdraw`, { headers: { Authorization: teacherToken } });
        await teacher.page.request.delete(`/api/teacher/exams/${examId}`, { headers: { Authorization: teacherToken } });
      }
      await Promise.all([student.context.close(), teacher.context.close(), admin.context.close()]);
    }
  });

  test("questions sous une leçon : l'élève demande, l'enseignant répond", async ({ browser }) => {
    test.setTimeout(90_000);
    const student = await as(browser, 'student');
    const teacher = await as(browser, 'teacher');
    const text = `Je ne comprends pas cette étape (${Date.now()})`;
    try {
      const page = student.page;
      await page.goto('/student/enrollments');
      await page.getByRole('link', { name: 'Ouvrir' }).first().click();
      await page.locator('main a[href^="/student/lessons/"]').first().click();
      const section = page.locator('#questions');
      await expect(section.getByRole('heading', { name: 'Questions sur la leçon' })).toBeVisible();
      await section.getByLabel('Votre question').fill(`${text} : pourquoi $x^2 \\geq 0$ ?`);
      await section.getByRole('button', { name: 'Poser la question' }).click();
      const thread = section.locator('li', { hasText: text }).first();
      await expect(thread).toBeVisible();
      await expect(thread.getByText(/En attente de l.enseignant/)).toBeVisible();
      await expect(thread.locator('.katex').first()).toBeVisible();

      // the teacher finds it in their inbox and answers from there
      await teacher.page.goto('/teacher/questions');
      await expect(teacher.page.getByRole('heading', { level: 1, name: 'Questions des élèves' })).toBeVisible();
      const inbox = teacher.page.locator('li', { hasText: text }).first();
      test.skip(await inbox.count() === 0, "la leçon ouverte n'est pas attribuée à l'enseignant de démonstration");
      await inbox.getByRole('button', { name: 'Répondre' }).click();
      await inbox.getByLabel('Votre réponse').fill('Un carré est un produit de deux nombres de même signe.');
      await inbox.getByRole('button', { name: 'Envoyer la réponse' }).click();
      await expect(teacher.page.getByText('Aucune question en attente').or(teacher.page.locator('li', { hasText: text })).first()).toBeVisible();
      await snap(teacher.page, 'enseignant-questions');

      await page.reload();
      const answered = page.locator('#questions li', { hasText: text }).first();
      await expect(answered.getByText('Répondu')).toBeVisible();
      await expect(answered.getByText('Un carré est un produit')).toBeVisible();
      await expect(answered.getByText('Enseignant', { exact: true })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await snap(page, 'eleve-questions');

      // the notification leads back to the question
      await page.goto('/notifications');
      await expect(page.getByText('Réponse à votre question').first()).toBeVisible();
    } finally {
      // clean up: the student deletes their question (and its answers with it)
      const page = student.page;
      const mine = page.locator('#questions li', { hasText: text }).first();
      if (!page.url().includes('/student/lessons/')) await page.goBack().catch(() => undefined);
      if (await mine.count()) {
        await mine.getByRole('button', { name: 'Supprimer la question' }).click();
        await page.getByRole('alertdialog').getByRole('button', { name: 'Supprimer' }).click();
        await expect(page.locator('#questions li', { hasText: text })).toHaveCount(0);
      }
      await Promise.all([student.context.close(), teacher.context.close()]);
    }
  });

  test("cahier d'erreurs et indice dans l'éditeur d'exercice", async ({ browser }) => {
    const student = await as(browser, 'student');
    const teacher = await as(browser, 'teacher');
    try {
      await student.page.goto('/student/mistakes');
      await expect(student.page.getByRole('heading', { level: 1, name: /Cahier d.erreurs/ })).toBeVisible();
      await expect(student.page.getByRole('navigation', { name: 'Espace' }).getByRole('link', { name: /Cahier d.erreurs/ })).toBeVisible();
      await expect(student.page.getByRole('main')).toContainText(/Aucune erreur à revoir|À revoir maintenant|Erreurs récentes/);
      await snap(student.page, 'eleve-cahier-erreurs');

      await teacher.page.goto('/teacher/lessons');
      await teacher.page.locator('main a[href^="/teacher/chapters/"]').first().click();
      await expect(teacher.page).toHaveURL(/\/teacher\/chapters\/\d+$/);
      await teacher.page.goto(`${teacher.page.url()}/exercises/new`);
      await expect(teacher.page.getByText(/Indice \(facultatif/).first()).toBeVisible();
      await expect(teacher.page.getByText(/une étape par paragraphe/).first()).toBeVisible();
    } finally {
      await Promise.all([student.context.close(), teacher.context.close()]);
    }
  });
});
