// Which subjects a student actually takes: compulsory ones unless excluded, elected ones
// only if enrolled. Reports and portals show marks for these only.
export type GradeSubject = { id: string; name: string; type: 'compulsory' | 'elected'; deleted: boolean }

const key = (name: string) => name.trim().toLowerCase()

export function assignedSubjects(subjects: GradeSubject[], enrolled: ReadonlySet<string>, excluded: ReadonlySet<string>): string[] {
  return subjects
    .filter((s) => !s.deleted && (s.type === 'compulsory' ? !excluded.has(s.id) : enrolled.has(s.id)))
    .map((s) => s.name)
}

/**
 * A test for "does this mark belong on this student's report?". A name the grade's subject list
 * has never had (an older upload, say) is kept rather than silently dropped.
 */
export function subjectFilter(subjects: GradeSubject[], enrolled: ReadonlySet<string>, excluded: ReadonlySet<string>): (subject: string) => boolean {
  const known = new Set(subjects.map((s) => key(s.name)))
  const taken = new Set(assignedSubjects(subjects, enrolled, excluded).map(key))
  return (subject) => taken.has(key(subject)) || !known.has(key(subject))
}
