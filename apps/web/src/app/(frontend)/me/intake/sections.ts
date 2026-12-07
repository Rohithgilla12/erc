import type { IntakeSection } from '@erc/domain'

export const SECTION_TITLES: Readonly<Record<IntakeSection, string>> = {
  running: 'Your running',
  lifestyle: 'Sleep, food, and habits',
  health: 'Your health',
}

/** Why the intake exists, said the same way on the form, the summary, and /me. */
export const INTAKE_PURPOSE =
  'Your coach uses these answers to assess where you are starting from and to plan safely. They are for that assessment only and are not medical advice; for a health worry, see a doctor.'
