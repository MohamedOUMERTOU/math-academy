-- DEV ONLY demo data (loaded by the "dev" profile), in French like the interface.
-- Structure: programme → 2 semesters → modules → chapters → courses → lessons; quizzes, exercises and tips per chapter.
-- keycloak_id values match the fixed user IDs in keycloak/realm-math-academy.json.
-- Replaces V100 (old structure); users are kept when they already exist.

INSERT INTO user_profile (keycloak_id, email, first_name, last_name, bio, role, status, role_request_status, created_at, updated_at, created_by, updated_by) VALUES
  ('11111111-1111-4111-8111-111111111111', 'admin@mathacademy.local',   'Amina',   'Admin',   NULL, 'ADMIN',   'ACTIVE', 'NONE', now(), now(), 'system', 'system'),
  ('22222222-2222-4222-8222-222222222222', 'teacher@mathacademy.local', 'Youssef', 'Bennani',
   'Professeur agrégé de mathématiques, 12 ans d''expérience au lycée et en classes préparatoires.',
   'TEACHER', 'ACTIVE', 'NONE', now(), now(), 'system', 'system'),
  ('33333333-3333-4333-8333-333333333333', 'student@mathacademy.local', 'Sara',    'Alaoui',  NULL, 'STUDENT', 'ACTIVE', 'NONE', now(), now(), 'system', 'system')
ON CONFLICT (keycloak_id) DO NOTHING;

-- Programmes ---------------------------------------------------------------------
INSERT INTO curriculum (title, slug, description, level, stream, price, status, featured, created_at, updated_at, created_by, updated_by) VALUES
  ('Mathématiques – 3ème année collège', 'maths-3eme-college',
   'Le programme officiel de 3ème année collège : calcul littéral, équations, théorèmes de Pythagore et de Thalès. Cours, exemples et exercices corrigés.',
   'MIDDLE_SCHOOL', NULL, NULL, 'PUBLISHED', TRUE, now() - interval '3 days', now(), 'system', 'system'),
  ('Mathématiques – 2ème Bac Sciences économiques', 'maths-2bac-sciences-economiques',
   'Analyse et probabilités pour la 2ème année Bac Sciences économiques : limites, continuité, dérivation, probabilités conditionnelles, et examens nationaux corrigés.',
   'SECOND_BAC', 'SCIENCES_ECONOMIQUES', 450.00, 'PUBLISHED', TRUE, now() - interval '2 days', now(), 'system', 'system'),
  ('Mathématiques – 2ème Bac Sciences mathématiques A', 'maths-2bac-sm-a',
   'Programme de 2ème année Bac Sciences mathématiques A. En cours de préparation.',
   'SECOND_BAC', 'SM_A', NULL, 'DRAFT', FALSE, now() - interval '1 day', now(), 'system', 'system');

-- Deux semestres par programme ---------------------------------------------------------
INSERT INTO semester (curriculum_id, number, created_at, updated_at, created_by, updated_by)
SELECT cu.id, n.number, now(), now(), 'system', 'system'
FROM curriculum cu CROSS JOIN (VALUES (1), (2)) AS n(number);

-- Modules : un par semestre utilisé --------------------------------------------------
INSERT INTO module (semester_id, title, position, created_at, updated_at, created_by, updated_by)
SELECT s.id, v.title, 1, now(), now(), 'system', 'system'
FROM (VALUES
  ('maths-3eme-college',              1, 'Algèbre'),
  ('maths-3eme-college',              2, 'Géométrie'),
  ('maths-2bac-sciences-economiques', 1, 'Analyse'),
  ('maths-2bac-sciences-economiques', 2, 'Probabilités'),
  ('maths-2bac-sm-a',                 1, 'Algèbre')
) AS v(slug, semester, title)
JOIN curriculum cu ON cu.slug = v.slug
JOIN semester s ON s.curriculum_id = cu.id AND s.number = v.semester;

-- Chapitres ---------------------------------------------------------------------------
INSERT INTO chapter (semester_id, module_id, title, description, position, created_at, updated_at, created_by, updated_by)
SELECT s.id, m.id, v.title, v.description, v.pos, now(), now(), 'system', 'system'
FROM (VALUES
  ('maths-3eme-college',              1, 'Calcul littéral',               'Expressions, développement et factorisation.', 1),
  ('maths-3eme-college',              1, 'Équations du premier degré',    NULL, 2),
  ('maths-3eme-college',              2, 'Triangles',                     'Triangle rectangle et longueurs proportionnelles.', 1),
  ('maths-2bac-sciences-economiques', 1, 'Limites et continuité',         NULL, 1),
  ('maths-2bac-sciences-economiques', 1, 'Dérivation',                    NULL, 2),
  ('maths-2bac-sciences-economiques', 2, 'Probabilités conditionnelles',  NULL, 1),
  ('maths-2bac-sm-a',                 1, 'Structures algébriques',        NULL, 1)
) AS v(slug, semester, title, description, pos)
JOIN curriculum cu ON cu.slug = v.slug
JOIN semester s ON s.curriculum_id = cu.id AND s.number = v.semester
JOIN module m ON m.semester_id = s.id;

-- Cours (titres uniques dans ce jeu de démonstration) ------------------------------------
INSERT INTO course (chapter_id, title, description, position, created_at, updated_at, created_by, updated_by)
SELECT ch.id, v.title, NULL, v.pos, now(), now(), 'system', 'system'
FROM (VALUES
  ('Calcul littéral',              'Le calcul littéral',             1),
  ('Équations du premier degré',   'Résoudre une équation',          1),
  ('Équations du premier degré',   'Problèmes',                      2),
  ('Triangles',                    'Triangle rectangle',             1),
  ('Triangles',                    'Proportionnalité dans le triangle', 2),
  ('Limites et continuité',        'Limites et continuité d''une fonction', 1),
  ('Dérivation',                   'Dérivées usuelles',              1),
  ('Probabilités conditionnelles', 'Conditionnement',                1),
  ('Structures algébriques',       'Groupes',                        1)
) AS v(chapter, title, pos)
JOIN chapter ch ON ch.title = v.chapter;

-- Leçons (titres uniques dans ce jeu de démonstration) ----------------------------------
INSERT INTO lesson (course_id, title, summary, position, estimated_minutes, created_at, updated_at, created_by, updated_by)
SELECT co.id, v.title, v.summary, v.pos, v.minutes, now(), now(), 'system', 'system'
FROM (VALUES
  ('Le calcul littéral',                    'Expressions littérales',        'Traduire une phrase par une expression algébrique.', 1, 30),
  ('Le calcul littéral',                    'Développer et réduire',         'Regrouper les termes semblables et supprimer les parenthèses.', 2, 35),
  ('Résoudre une équation',                 'Résoudre ax + b = c',           'Isoler l''inconnue par des opérations équilibrées.', 1, 40),
  ('Problèmes',                             'Mise en équation de problèmes', 'Modéliser une situation par une équation.', 1, 45),
  ('Triangle rectangle',                    'Théorème de Pythagore',         'Le triangle rectangle et la relation entre ses côtés.', 1, 40),
  ('Proportionnalité dans le triangle',     'Théorème de Thalès',            'Droites parallèles et longueurs proportionnelles.', 1, 40),
  ('Limites et continuité d''une fonction', 'Limites d''une fonction',       'Comportement d''une fonction au voisinage d''un point et à l''infini.', 1, 50),
  ('Limites et continuité d''une fonction', 'Continuité',                    'Fonctions continues et théorème des valeurs intermédiaires.', 2, 45),
  ('Dérivées usuelles',                     'Règles de dérivation',          'Somme, produit, quotient et composée.', 1, 55),
  ('Conditionnement',                       'Formule de Bayes',              'Mettre à jour une probabilité avec une nouvelle information.', 1, 50),
  ('Groupes',                               'Groupes et sous-groupes',       'Axiomes, exemples et caractérisation des sous-groupes.', 1, 60)
) AS v(course, title, summary, pos, minutes)
JOIN course co ON co.title = v.course;

-- Attributions : un enseignant par programme ; le programme SM A reste libre exprès ------------
INSERT INTO teacher_assignment (curriculum_id, teacher_id, assigned_by, assigned_at, created_at, updated_at, created_by, updated_by)
SELECT cu.id, t.id, a.id, now(), now(), now(), 'system', 'system'
FROM curriculum cu
CROSS JOIN (SELECT id FROM user_profile WHERE keycloak_id = '22222222-2222-4222-8222-222222222222') t
CROSS JOIN (SELECT id FROM user_profile WHERE keycloak_id = '11111111-1111-4111-8111-111111111111') a
WHERE cu.slug IN ('maths-3eme-college', 'maths-2bac-sciences-economiques');

-- Contenu publié (version 1) -------------------------------------------------------------
INSERT INTO lesson_content (lesson_id, version, body_markdown, status, author_id, submitted_at, published_at, created_at, updated_at, created_by, updated_by)
SELECT l.id, 1, v.body, 'PUBLISHED', t.id, now(), now(), now(), now(), 'system', 'system'
FROM (VALUES
  ('Expressions littérales', E'## Qu''est-ce qu''une variable ?\n\nUne **variable** est une lettre qui représente un nombre inconnu. « Trois de plus qu''un nombre » s''écrit $x + 3$.\n\n### Exemple\n\nLe périmètre d''un carré de côté $c$ est $P = 4c$.\n\n> Conseil : précisez toujours ce que représente votre lettre.'),
  ('Développer et réduire', E'## Termes semblables\n\nOn additionne les termes de même partie littérale : $3x + 5x = 8x$.\n\n## Développer\n\n$$k(a + b) = ka + kb$$\n\n### Exemple\n\n$2(x + 4) - 3x = 2x + 8 - 3x = -x + 8$'),
  ('Résoudre ax + b = c', E'## Méthode\n\nPour résoudre $ax + b = c$ avec $a \\neq 0$ :\n\n1. on soustrait $b$ aux deux membres : $ax = c - b$\n2. on divise par $a$ : $x = \\dfrac{c - b}{a}$\n\n### Exemple\n\n$3x + 4 = 19 \\iff 3x = 15 \\iff x = 5$'),
  ('Mise en équation de problèmes', E'## Quatre étapes\n\n1. Choisir l''inconnue.\n2. Écrire l''équation.\n3. La résoudre.\n4. Vérifier et conclure par une phrase.\n\n### Exemple\n\nDeux entiers consécutifs ont pour somme 41 : $n + (n + 1) = 41$, donc $n = 20$.'),
  ('Théorème de Pythagore', E'## Énoncé\n\nDans un triangle $ABC$ rectangle en $C$ :\n\n$$AB^2 = AC^2 + BC^2$$\n\n### Exemple\n\nSi $AC = 3$ et $BC = 4$ alors $AB = \\sqrt{9 + 16} = 5$.'),
  ('Théorème de Thalès', E'## Énoncé\n\nSi $(MN) \\parallel (BC)$ avec $M \\in [AB]$ et $N \\in [AC]$, alors\n\n$$\\frac{AM}{AB} = \\frac{AN}{AC} = \\frac{MN}{BC}$$'),
  ('Limites d''une fonction', E'## Définition (intuitive)\n\n$\\lim_{x \\to a} f(x) = L$ signifie que $f(x)$ est aussi proche que l''on veut de $L$ dès que $x$ est assez proche de $a$.\n\n### Limites de référence\n\n$$\\lim_{x \\to +\\infty} \\frac{1}{x} = 0 \\qquad \\lim_{x \\to 0} \\frac{e^x - 1}{x} = 1$$'),
  ('Continuité', E'## Définition\n\n$f$ est continue en $a$ lorsque $\\lim_{x \\to a} f(x) = f(a)$.\n\n## Théorème des valeurs intermédiaires\n\nSi $f$ est continue sur $[a, b]$ et si $k$ est compris entre $f(a)$ et $f(b)$, l''équation $f(x) = k$ admet au moins une solution dans $[a, b]$.'),
  ('Règles de dérivation', E'## Règles\n\n| Fonction | Dérivée |\n|---|---|\n| $u + v$ | $u'' + v''$ |\n| $uv$ | $u''v + uv''$ |\n| $\\frac{u}{v}$ | $\\frac{u''v - uv''}{v^2}$ |')
) AS v(title, body)
JOIN lesson l ON l.title = v.title
CROSS JOIN (SELECT id FROM user_profile WHERE keycloak_id = '22222222-2222-4222-8222-222222222222') t;

-- Nouvelle version de « Règles de dérivation » en attente de validation par l'administrateur -----
INSERT INTO lesson_content (lesson_id, version, body_markdown, status, author_id, submitted_at, created_at, updated_at, created_by, updated_by)
SELECT l.id, 2,
       E'## Règles\n\n| Fonction | Dérivée |\n|---|---|\n| $u + v$ | $u'' + v''$ |\n| $uv$ | $u''v + uv''$ |\n| $\\frac{u}{v}$ | $\\frac{u''v - uv''}{v^2}$ |\n\n## Dérivée d''une composée\n\n$$(g \\circ f)''(x) = g''(f(x)) \\cdot f''(x)$$',
       'PENDING', t.id, now(), now(), now(), 'system', 'system'
FROM lesson l
CROSS JOIN (SELECT id FROM user_profile WHERE keycloak_id = '22222222-2222-4222-8222-222222222222') t
WHERE l.title = 'Règles de dérivation';

-- Un lien externe sur la leçon publiée « Théorème de Pythagore » ------------------------------
INSERT INTO resource (lesson_content_id, title, type, role, external_url, position, created_at, updated_at, created_by, updated_by)
SELECT lc.id, 'Théorème de Pythagore (Wikipédia)', 'LINK', 'COURSE', 'https://fr.wikipedia.org/wiki/Th%C3%A9or%C3%A8me_de_Pythagore', 1, now(), now(), 'system', 'system'
FROM lesson_content lc JOIN lesson l ON l.id = lc.lesson_id
WHERE l.title = 'Théorème de Pythagore' AND lc.status = 'PUBLISHED';

-- Élève : inscription ACTIVE au collège, EN ATTENTE en 2ème Bac, première leçon lue -------
INSERT INTO enrollment (student_id, curriculum_id, status, decided_by, decided_at, activated_at, created_at, updated_at, created_by, updated_by)
SELECT s.id, cu.id, 'ACTIVE', a.id, now() - interval '1 day', now() - interval '1 day', now() - interval '2 days', now(), 'system', 'system'
FROM curriculum cu
CROSS JOIN (SELECT id FROM user_profile WHERE keycloak_id = '33333333-3333-4333-8333-333333333333') s
CROSS JOIN (SELECT id FROM user_profile WHERE keycloak_id = '11111111-1111-4111-8111-111111111111') a
WHERE cu.slug = 'maths-3eme-college';

INSERT INTO enrollment (student_id, curriculum_id, status, created_at, updated_at, created_by, updated_by)
SELECT s.id, cu.id, 'PENDING', now() - interval '3 hours', now(), 'system', 'system'
FROM curriculum cu
CROSS JOIN (SELECT id FROM user_profile WHERE keycloak_id = '33333333-3333-4333-8333-333333333333') s
WHERE cu.slug = 'maths-2bac-sciences-economiques';

INSERT INTO lesson_progress (student_id, lesson_id, status, first_opened_at, last_accessed_at, completed_at, created_at, updated_at, created_by, updated_by)
SELECT s.id, l.id, 'COMPLETED', now() - interval '20 hours', now() - interval '20 hours', now() - interval '20 hours', now(), now(), 'system', 'system'
FROM lesson l
CROSS JOIN (SELECT id FROM user_profile WHERE keycloak_id = '33333333-3333-4333-8333-333333333333') s
WHERE l.title = 'Expressions littérales';

-- Exercices et quiz (publiés), rattachés au chapitre ------------------------------------------
INSERT INTO exercise (chapter_id, title, instructions, difficulty, position, status, author_id, submitted_at, published_at, created_at, updated_at, created_by, updated_by)
SELECT ch.id, v.title, v.instructions, v.difficulty, 1, 'PUBLISHED', t.id, now(), now(), now(), now(), 'system', 'system'
FROM (VALUES
  ('Équations du premier degré', 'Entraînement : équations du premier degré', 'Résolvez chaque équation. Donnez les valeurs exactes.', 'EASY'),
  ('Calcul littéral',            'Entraînement : développer et réduire',     'Donnez vos réponses sous forme réduite.', 'MEDIUM')
) AS v(chapter, title, instructions, difficulty)
JOIN chapter ch ON ch.title = v.chapter
CROSS JOIN (SELECT id FROM user_profile WHERE keycloak_id = '22222222-2222-4222-8222-222222222222') t;

INSERT INTO exercise_question (exercise_id, position, type, prompt, points, expected_numeric, tolerance, expected_text, expected_expression, explanation, created_at, updated_at, created_by, updated_by)
SELECT e.id, v.pos, v.type, v.prompt, v.points, v.num, v.tol, v.txt, v.expr, v.explanation, now(), now(), 'system', 'system'
FROM (VALUES
  ('Entraînement : équations du premier degré', 1, 'NUMERIC', 'Résoudre $2x + 3 = 11$. Quelle est la valeur de $x$ ?', 1, 4::numeric, NULL::numeric, NULL, NULL, '$2x = 8$ donc $x = 4$.'),
  ('Entraînement : équations du premier degré', 2, 'MULTIPLE_CHOICE', 'Quelle valeur est solution de $5 - x = 2$ ?', 1, NULL, NULL, NULL, NULL, 'On soustrait 5 : $-x = -3$, donc $x = 3$.'),
  ('Entraînement : équations du premier degré', 3, 'TRUE_FALSE', '$x = -1$ est solution de $3x + 3 = 0$.', 1, NULL, NULL, NULL, NULL, '$3 \times (-1) + 3 = 0$.'),
  ('Entraînement : équations du premier degré', 4, 'TEXT', 'Expliquez en une phrase pourquoi on peut soustraire le même nombre aux deux membres.', 2, NULL, NULL,
   'Les deux membres restent égaux : une équation est une balance.', NULL, NULL),
  ('Entraînement : développer et réduire', 1, 'EXPRESSION', 'Développer et réduire $2(x + 4) - 3x$.', 2, NULL, NULL, NULL, '-x + 8', '$2x + 8 - 3x = -x + 8$.'),
  ('Entraînement : développer et réduire', 2, 'EXPRESSION', 'Développer $(x + 1)^2$.', 2, NULL, NULL, NULL, 'x^2 + 2x + 1', 'On utilise $(a+b)^2 = a^2 + 2ab + b^2$.')
) AS v(exercise, pos, type, prompt, points, num, tol, txt, expr, explanation)
JOIN exercise e ON e.title = v.exercise;

INSERT INTO exercise_option (question_id, label, correct, position, created_at, updated_at, created_by, updated_by)
SELECT q.id, v.label, v.correct, v.pos, now(), now(), 'system', 'system'
FROM (VALUES
  ('Quelle valeur est solution de $5 - x = 2$ ?', '$x = 7$', FALSE, 1),
  ('Quelle valeur est solution de $5 - x = 2$ ?', '$x = 3$', TRUE, 2),
  ('Quelle valeur est solution de $5 - x = 2$ ?', '$x = -3$', FALSE, 3),
  ('$x = -1$ est solution de $3x + 3 = 0$.', 'Vrai', TRUE, 1),
  ('$x = -1$ est solution de $3x + 3 = 0$.', 'Faux', FALSE, 2)
) AS v(prompt, label, correct, pos)
JOIN exercise_question q ON q.prompt = v.prompt;

INSERT INTO quiz (chapter_id, title, description, time_limit_minutes, max_attempts, passing_score_pct, show_answers, shuffle_questions, position, status, author_id, submitted_at, published_at, created_at, updated_at, created_by, updated_by)
SELECT ch.id, 'Quiz : théorème de Pythagore', 'Trois questions, 10 minutes, 3 tentatives.', 10, 3, 60, 'AFTER_SUBMIT', TRUE, 1, 'PUBLISHED', t.id, now(), now(), now(), now(), 'system', 'system'
FROM chapter ch
CROSS JOIN (SELECT id FROM user_profile WHERE keycloak_id = '22222222-2222-4222-8222-222222222222') t
WHERE ch.title = 'Triangles';

INSERT INTO quiz_question (quiz_id, position, type, prompt, points, expected_numeric, tolerance, expected_expression, explanation, created_at, updated_at, created_by, updated_by)
SELECT z.id, v.pos, v.type, v.prompt, 1, v.num, v.tol, v.expr, v.explanation, now(), now(), 'system', 'system'
FROM (VALUES
  (1, 'NUMERIC', 'Un triangle rectangle a des côtés de l''angle droit de longueurs $6$ et $8$. Quelle est la longueur de l''hypoténuse ?', 10::numeric, NULL::numeric, NULL, '$\sqrt{36 + 64} = 10$.'),
  (2, 'TRUE_FALSE', 'Un triangle de côtés $5$, $12$ et $13$ est rectangle.', NULL, NULL, NULL, '$25 + 144 = 169 = 13^2$.'),
  (3, 'EXPRESSION', 'Exprimer $c^2$ en fonction des côtés $a$ et $b$ de l''angle droit.', NULL, NULL, 'a^2 + b^2', 'C''est l''énoncé du théorème.')
) AS v(pos, type, prompt, num, tol, expr, explanation)
CROSS JOIN (SELECT id FROM quiz WHERE title = 'Quiz : théorème de Pythagore') z;

INSERT INTO quiz_option (question_id, label, correct, position, created_at, updated_at, created_by, updated_by)
SELECT q.id, v.label, v.correct, v.pos, now(), now(), 'system', 'system'
FROM (VALUES ('Vrai', TRUE, 1), ('Faux', FALSE, 2)) AS v(label, correct, pos)
JOIN quiz_question q ON q.type = 'TRUE_FALSE';

-- Astuces (publiées) --------------------------------------------------------------------------
INSERT INTO chapter_tip (chapter_id, title, body, position, status, author_id, submitted_at, published_at, created_at, updated_at, created_by, updated_by)
SELECT ch.id, v.title, v.body, v.pos, 'PUBLISHED', t.id, now(), now(), now(), now(), 'system', 'system'
FROM (VALUES
  ('Calcul littéral', 'Vérifier un développement', 'Remplacez $x$ par une valeur simple (par exemple $x = 1$) dans l''expression de départ et dans le résultat : les deux nombres doivent être égaux.', 1),
  ('Triangles',       'Repérer l''hypoténuse',     'L''hypoténuse est toujours le côté **opposé à l''angle droit**, et c''est le plus long des trois côtés.', 1)
) AS v(chapter, title, body, pos)
JOIN chapter ch ON ch.title = v.chapter
CROSS JOIN (SELECT id FROM user_profile WHERE keycloak_id = '22222222-2222-4222-8222-222222222222') t;
