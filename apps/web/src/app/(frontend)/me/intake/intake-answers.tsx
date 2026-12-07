import { INTAKE_QUESTIONS, INTAKE_SECTIONS, intakeAnswerText, type IntakeAnswers, type IntakeKey, type IntakeSection } from '@erc/domain'
import React from 'react'

import { SECTION_TITLES } from './sections'

function Row({ label, text }: { label: string; text: string | null }) {
  return (
    <div className="intake-answer">
      <dt>{label}</dt>
      <dd>{text ?? <span className="intake-empty">Not answered</span>}</dd>
    </div>
  )
}

function Rows({ answers, section, homeCity }: { answers: IntakeAnswers; section: IntakeSection; homeCity: string | null | undefined }) {
  return (
    <dl className="intake-answers">
      {section === 'running' && homeCity !== undefined ? <Row label="Where you live" text={homeCity} /> : null}
      {INTAKE_QUESTIONS.filter((q) => q.section === section).map((q) => (
        <Row key={q.key} label={q.label} text={intakeAnswerText(q.key, answers[q.key as IntakeKey])} />
      ))}
    </dl>
  )
}

/**
 * The answers as a reader sees them, section by section in the registry's order. `homeCity` is the member's city
 * name, shown with the running answers; leave it out where the city is not part of what is shared.
 */
export function IntakeAnswersList({ answers, homeCity }: { answers: IntakeAnswers; homeCity?: string | null }) {
  return (
    <>
      {INTAKE_SECTIONS.map((section) => (
        <React.Fragment key={section}>
          <h3 className="intake-answers-title">{SECTION_TITLES[section]}</h3>
          <Rows answers={answers} section={section} homeCity={homeCity} />
        </React.Fragment>
      ))}
    </>
  )
}
