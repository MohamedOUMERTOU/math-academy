package com.mathacademy.enums;

import java.util.EnumSet;
import java.util.Set;

/** Streams (filières) of the Moroccan secondary system, with the levels where each one exists. */
public enum Stream {
    // Tronc commun
    TC_SCIENCES(MathLevel.COMMON_CORE),
    TC_TECHNOLOGIQUE(MathLevel.COMMON_CORE),
    TC_LETTRES(MathLevel.COMMON_CORE),
    // 1ère année Bac
    SCIENCES_MATHS(MathLevel.FIRST_BAC),
    SCIENCES_EXPERIMENTALES(MathLevel.FIRST_BAC),
    SCIENCES_ECO_GESTION(MathLevel.FIRST_BAC),
    // 2ème année Bac
    SM_A(MathLevel.SECOND_BAC),
    SM_B(MathLevel.SECOND_BAC),
    PC(MathLevel.SECOND_BAC),
    SVT(MathLevel.SECOND_BAC),
    SCIENCES_AGRONOMIQUES(MathLevel.SECOND_BAC),
    SCIENCES_ECONOMIQUES(MathLevel.SECOND_BAC),
    SGC(MathLevel.SECOND_BAC),
    // both Bac years
    STE(MathLevel.FIRST_BAC, MathLevel.SECOND_BAC),
    STM(MathLevel.FIRST_BAC, MathLevel.SECOND_BAC),
    LETTRES_SH(MathLevel.FIRST_BAC, MathLevel.SECOND_BAC);

    private final Set<MathLevel> levels;

    Stream(MathLevel first, MathLevel... others) {
        this.levels = EnumSet.of(first, others);
    }

    public boolean existsAt(MathLevel level) {
        return levels.contains(level);
    }
}
