// Mirrors lib/cards/groups.ts on the web: the group printed on an ID card.
const COLLEGE_GROUPS = ['Pre-Engineering', 'Pre-Medical', 'General Science', 'Commerce'] as const;
const MATRIC_GROUPS = ['Biology', 'Engineering'] as const;

/** 9 and 10 (matric) choose Biology or Engineering; 11, 12 and I.Com choose from the four college groups. */
export function groupsForGrade(gradeLevel: string): readonly string[] {
  const g = gradeLevel.trim().toUpperCase();
  return g === '9' || g === '10' ? MATRIC_GROUPS : COLLEGE_GROUPS;
}
