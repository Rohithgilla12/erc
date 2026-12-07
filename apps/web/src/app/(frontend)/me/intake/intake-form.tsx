'use client'

import { ANALYTICS_EVENTS, INTAKE_QUESTIONS, type FieldErrors, type IntakeQuestion, type IntakeSection } from '@erc/domain'
import React, { useActionState } from 'react'

import { saveIntakeAction, type IntakeFormState } from './actions'
import { SECTION_TITLES } from './sections'

const describedBy = (...ids: (string | false | undefined)[]) => ids.filter(Boolean).join(' ') || undefined

function Question({ question, value, error }: { question: IntakeQuestion; value: string; error: string | undefined }) {
  const id = `intake-${question.key}`
  const helpId = question.help ? `${id}-help` : undefined
  const errorId = error ? `${id}-error` : undefined
  const notes = (
    <>
      {question.help ? (
        <span className="member-hint" id={helpId}>
          {question.help}
        </span>
      ) : null}
      {error ? (
        <span className="member-error" id={errorId}>
          {error}
        </span>
      ) : null}
    </>
  )
  const label = (
    <span>
      {question.label}
      {question.kind === 'number' && question.unit ? <span className="intake-unit"> ({question.unit})</span> : null}
      {question.required ? null : <span className="intake-unit"> (optional)</span>}
    </span>
  )

  if (question.kind === 'choice' || question.kind === 'multi') {
    const ticked = new Set(value.split(','))
    return (
      <fieldset className="intake-choice" aria-describedby={describedBy(helpId, errorId)}>
        <legend>{label}</legend>
        {question.options
          .filter((option) => !option.retired)
          .map((option) => (
            <label className="member-check" key={option.value}>
              {question.kind === 'choice' ? (
                <input type="radio" name={question.key} value={option.value} required={question.required} defaultChecked={value === option.value} />
              ) : (
                <input type="checkbox" name={question.key} value={option.value} defaultChecked={ticked.has(option.value)} />
              )}
              <span>{option.label}</span>
            </label>
          ))}
        {notes}
      </fieldset>
    )
  }

  const common = {
    id,
    name: question.key,
    defaultValue: value,
    required: question.required,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': describedBy(helpId, errorId),
  }
  return (
    <label className="member-field">
      {label}
      {question.kind === 'text' && question.multiline ? (
        <textarea {...common} rows={3} maxLength={question.maxLength} />
      ) : question.kind === 'text' ? (
        <input {...common} type="text" maxLength={question.maxLength} />
      ) : question.kind === 'time' ? (
        <input {...common} type="text" placeholder="mm:ss" autoComplete="off" className="intake-short" />
      ) : (
        <input {...common} type="text" inputMode={question.integer ? 'numeric' : 'decimal'} autoComplete="off" className="intake-short" />
      )}
      {notes}
    </label>
  )
}

const SECTION_NOTES: Partial<Record<IntakeSection, string>> = {
  lifestyle: 'Recovery and habits shape how much training you can absorb. There are no wrong answers.',
  health: 'Answer what you are comfortable with. ERC never shows these to club staff.',
}

const QUESTIONS: readonly IntakeQuestion[] = INTAKE_QUESTIONS

function Group({ section, state, children }: { section: IntakeSection; state: IntakeFormState; children?: React.ReactNode }) {
  const note = SECTION_NOTES[section]
  return (
    <fieldset className="intake-group">
      <legend>{SECTION_TITLES[section]}</legend>
      <div className="intake-questions">
        {note ? <p className="member-note">{note}</p> : null}
        {children}
        {QUESTIONS.filter((q) => q.section === section).map((question) => (
          <Question key={question.key} question={question} value={state.values[question.key] ?? ''} error={state.errors?.[question.key]} />
        ))}
      </div>
    </fieldset>
  )
}

function HomeCity({ state, cityOptions }: { state: IntakeFormState; cityOptions: React.ReactNode }) {
  const error = state.errors?.homeCity
  return (
    <label className="member-field">
      <span>
        Where you live<span className="intake-unit"> (optional)</span>
      </span>
      <select
        name="homeCity"
        defaultValue={state.homeCity}
        aria-describedby={describedBy('intake-homeCity-help', error && 'intake-homeCity-error')}
        aria-invalid={error ? true : undefined}
      >
        {cityOptions}
      </select>
      <span className="member-hint" id="intake-homeCity-help">
        Heat, humidity, and hills change how a coach plans. This is the same home city that ranks races near you.
      </span>
      {error ? (
        <span className="member-error" id="intake-homeCity-error">
          {error}
        </span>
      ) : null}
    </label>
  )
}

export function IntakeForm({ initial, shareNote, cityOptions }: { initial: IntakeFormState; shareNote: string; cityOptions: React.ReactNode }) {
  const [state, action, pending] = useActionState(saveIntakeAction, initial)
  const errors: FieldErrors = state.errors ?? {}

  return (
    <form className="intake-form" id="intake-form" action={action}>
      {state.notice ? (
        <p className="member-alert" role="alert">
          {state.notice}
        </p>
      ) : null}
      {Object.keys(errors).length > 0 ? (
        <p className="member-alert" role="alert">
          Some answers need a look. They are marked below.
        </p>
      ) : null}

      <Group section="running" state={state}>
        <HomeCity state={state} cityOptions={cityOptions} />
      </Group>
      <Group section="lifestyle" state={state} />
      <Group section="health" state={state} />

      <fieldset className="intake-group">
        <legend>Sharing and consent</legend>
        <div className="intake-questions">
          <label className="member-check">
            <input type="checkbox" name="shareWithCoach" defaultChecked={state.shareWithCoach} aria-describedby="intake-share-help" />
            <span>Share my answers with my coach</span>
          </label>
          <span className="member-hint" id="intake-share-help">
            {shareNote}
          </span>
          <label className="member-check">
            <input
              type="checkbox"
              name="consent"
              required
              defaultChecked={state.consent}
              aria-invalid={errors.consent ? true : undefined}
              aria-describedby={errors.consent ? 'intake-consent-error' : undefined}
            />
            <span>ERC stores these answers to assess your starting point. They are not medical advice. Only you, and your coach if you choose, can see them.</span>
          </label>
          {errors.consent ? (
            <span className="member-error" id="intake-consent-error">
              {errors.consent}
            </span>
          ) : null}
        </div>
      </fieldset>

      <div className="member-row">
        <button className="button" type="submit" disabled={pending} data-umami-event={ANALYTICS_EVENTS.intakeSave}>
          {pending ? 'Saving…' : 'Save my answers'}
        </button>
        {state.editing ? <a href="/me/intake">Cancel</a> : null}
      </div>
    </form>
  )
}
