/** Evaluates achievement criteria (from content/achievements) against a user's progress facts. */

export type Criteria =
  | { type: 'courseCompleted'; course: string }
  | { type: 'coursesCompleted'; courses: string[] }
  | { type: 'projectsCompleted'; count: number }
  | { type: 'challengeCompleted' }

export interface ProgressFacts {
  completedCourses: Set<string>
  projectsCompleted: number
  challengeCompleted: boolean
}

export function meets(criteria: Criteria, facts: ProgressFacts): boolean {
  switch (criteria.type) {
    case 'courseCompleted':
      return facts.completedCourses.has(criteria.course)
    case 'coursesCompleted':
      return criteria.courses.every((c) => facts.completedCourses.has(c))
    case 'projectsCompleted':
      return facts.projectsCompleted >= criteria.count
    case 'challengeCompleted':
      return facts.challengeCompleted
    default:
      return false
  }
}
