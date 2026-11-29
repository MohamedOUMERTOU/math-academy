package com.mathacademy.exception;

import java.util.Map;

/** 404 — requested entity does not exist (or is not visible to the caller). Messages are in French for the UI. */
public class NotFoundException extends RuntimeException {

    private static final Map<String, String> LABELS = Map.ofEntries(
            Map.entry("Curriculum", "Programme"),
            Map.entry("Semester", "Semestre"),
            Map.entry("Course", "Cours"),
            Map.entry("Module", "Module"),
            Map.entry("Series", "Série d'exercices"),
            Map.entry("Series statement", "Énoncé de la série"),
            Map.entry("Series solution", "Corrigé de la série"),
            Map.entry("Tip", "Astuce"),
            Map.entry("Chapter", "Chapitre"),
            Map.entry("Lesson", "Leçon"),
            Map.entry("Published content of lesson", "Contenu publié de la leçon"),
            Map.entry("Content", "Contenu"),
            Map.entry("Resource", "Ressource"),
            Map.entry("Exercise", "Exercice"),
            Map.entry("Quiz", "Quiz"),
            Map.entry("Attempt", "Tentative"),
            Map.entry("Answer to question", "Réponse à la question"),
            Map.entry("Exam", "Examen"),
            Map.entry("Exam subject", "Sujet de l'examen"),
            Map.entry("Exam solution", "Corrigé de l'examen"),
            Map.entry("Enrollment", "Inscription"),
            Map.entry("User", "Utilisateur"),
            Map.entry("Notification", "Notification"),
            Map.entry("Message", "Message"),
            Map.entry("Setting", "Paramètre"),
            Map.entry("Thumbnail of curriculum", "Image du programme"));

    public NotFoundException(String entity, Object id) {
        super(LABELS.getOrDefault(entity, entity) + " " + id + " introuvable");
    }
}
