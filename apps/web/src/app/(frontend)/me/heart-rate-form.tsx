'use client'

import React, { useActionState } from 'react'

import { saveHeartRateAction, type HeartRateFormState, type HeartRateValues } from './actions'

const PERMALINK = '/me#training-load'

type Field = keyof HeartRateValues

const FIELDS: readonly { name: Field; label: string; help: string }[] = [
  { name: 'resting', label: 'Resting heart rate', help: 'Lying down, just after you wake. Take it on a few mornings and use the lowest.' },
  { name: 'max', label: 'Maximum heart rate', help: 'The highest you have seen in a hard effort. Leave empty to use the highest your runs recorded.' },
  { name: 'threshold', label: 'Threshold heart rate', help: 'What you can hold for about an hour of racing. Leave empty to estimate it.' },
]

/** `known` adds what ERC would use for an empty field, such as the highest heart rate the member's runs recorded. */
export function HeartRateForm({ initial, known }: { initial: HeartRateFormState; known: Partial<Record<Field, string>> }) {
  const [state, action, pending] = useActionState(saveHeartRateAction, initial, PERMALINK)
  const { values, errors } = state

  return (
    <form className="member-form" action={action}>
      {state.saved ? (
        <p className="member-saved" role="status">
          Saved. Your training load now uses these numbers.
        </p>
      ) : null}
      {state.notice ? (
        <p className="member-alert" role="alert">
          {state.notice}
        </p>
      ) : null}
      <div className="member-fields">
        {FIELDS.map(({ name, label, help }) => (
          <label className="member-field" key={name}>
            <span>{label} (beats a minute)</span>
            <input
              name={name}
              type="text"
              inputMode="numeric"
              maxLength={3}
              defaultValue={values[name]}
              aria-describedby={`hr-${name}-help${errors?.[name] ? ` hr-${name}-error` : ''}`}
              {...(errors?.[name] ? { 'aria-invalid': true as const } : {})}
            />
            <span className="member-hint" id={`hr-${name}-help`}>
              {help}
              {known[name] ? ` ${known[name]}` : null}
            </span>
            {errors?.[name] ? (
              <span className="member-error" id={`hr-${name}-error`}>
                {errors[name]}
              </span>
            ) : null}
          </label>
        ))}
      </div>
      <div className="member-row">
        <button className="button button-secondary" type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save heart rate'}
        </button>
      </div>
    </form>
  )
}
