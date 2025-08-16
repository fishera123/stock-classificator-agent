/**
 * Grade scale for all ranking metrics (1-5)
 */
export enum RankGrade {
  GRADE_1 = 1,
  GRADE_2 = 2,
  GRADE_3 = 3,
  GRADE_4 = 4,
  GRADE_5 = 5,
}

/**
 * Utility type for grade distribution analysis
 */
export interface GradeDistribution {
  grade1: number;
  grade2: number;
  grade3: number;
  grade4: number;
  grade5: number;
  total: number;
}

/**
 * Weight percentage (0-1, where 1 = 100%)
 */
export type WeightPercentage = number;
