import { describe, expect, it } from 'vitest'

import {
  INTAKE_QUESTIONS,
  intakeAnswerText,
  intakeFieldValue,
  missingIntakeAnswers,
  parseIntakeAnswers,
  parseIntakeSubmission,
  parseStoredIntake,
  type IntakeKey,
} from './intake'
import type { LocalDate } from './primitives'

const today = '2026-11-27' as LocalDate

const complete = {
  birthYear: '1990',
  goal: 'faster',
  weeklyKm: '25.5',
  sleepHours: '7',
  sleepQuality: 'fair',
  nutrition: 'regular',
  alcohol: 'monthly',
  tobacco: 'never',
  caffeine: 'one_two',
  conditions: ['asthma', 'thyroid'],
  onMedication: 'yes',
}

/** A row as the first intake form saved it on 2026-11-27, before the December questions. */
const savedBeforeDecember = {
  birthYear: 1990,
  goal: 'faster',
  goalDetail: 'Sub-50 10K',
  weeklyKm: 25.5,
  recent5k: 1625,
  recent10k: null,
  eventsLastYear: null,
  sleepHours: 7,
  sleepQuality: 'fair',
  nutrition: 'regular',
  nutritionNotes: null,
  healthCondition: 'cardiovascular',
  healthNotes: 'Mild hypertension, on tablets',
  injuries: 'Left calf',
  medications: 'Amlodipine',
}

describe('parseIntakeAnswers', () => {
  it('accepts the required answers and leaves every optional one null', () => {
    const parsed = parseIntakeAnswers(complete, today)
    expect(parsed).toEqual({
      ok: true,
      value: {
        birthYear: 1990,
        goal: 'faster',
        goalDetail: null,
        weeklyKm: 25.5,
        recent5k: null,
        recent10k: null,
        eventsLastYear: null,
        sleepHours: 7,
        sleepQuality: 'fair',
        nutrition: 'regular',
        nutritionNotes: null,
        alcohol: 'monthly',
        tobacco: 'never',
        caffeine: 'one_two',
        conditions: ['thyroid', 'asthma'],
        healthNotes: null,
        pastConditions: null,
        injuries: null,
        pastInjuries: null,
        onMedication: 'yes',
        medications: null,
      },
    })
  })

  it('refuses a key that names no question, alongside the other errors', () => {
    const parsed = parseIntakeAnswers({ ...complete, bloodType: 'O+', goal: '' }, today)
    expect(parsed).toEqual({ ok: false, error: { bloodType: 'This is not an intake question.', goal: 'Answer this question.' } })
  })

  it('names each missing required question, the new ones included', () => {
    const { sleepQuality: _sleep, conditions: _conditions, alcohol: _alcohol, ...rest } = complete
    const parsed = parseIntakeAnswers(rest, today)
    expect(parsed.ok ? [] : Object.keys(parsed.error).sort()).toEqual(['alcohol', 'conditions', 'sleepQuality'])
  })

  it('refuses the first form health key on a new submission', () => {
    const parsed = parseIntakeAnswers({ ...complete, healthCondition: 'none' }, today)
    expect(parsed.ok ? null : parsed.error.healthCondition).toBe('This is not an intake question.')
  })

  it.each(['28:4', '28:60', 'abc', '28.45', '1:75:00', ':30', '28:45:00:00'])('refuses the malformed time %s', (time) => {
    const parsed = parseIntakeAnswers({ ...complete, recent5k: time }, today)
    expect(parsed.ok ? null : parsed.error.recent5k).toMatch(/^Enter the time as minutes:seconds/)
  })

  it('reads a 10K slower than an hour written either way', () => {
    for (const time of ['62:10', '1:02:10']) {
      const parsed = parseIntakeAnswers({ ...complete, recent10k: time }, today)
      expect(parsed.ok && parsed.value.recent10k).toBe(3730)
    }
  })

  it('refuses a well-formed time outside the plausible range for the distance', () => {
    const parsed = parseIntakeAnswers({ ...complete, recent5k: '8:00' }, today)
    expect(parsed.ok ? null : parsed.error.recent5k).toBe('Enter a time from 12:00 to 2:00:00.')
  })

  it('refuses a choice outside its options', () => {
    const parsed = parseIntakeAnswers({ ...complete, alcohol: 'sometimes' }, today)
    expect(parsed.ok ? null : parsed.error.alcohol).toBe('Choose one of the options.')
  })

  it('refuses a birth year under the member age, and a fractional year', () => {
    for (const birthYear of ['2010', '1990.5']) {
      const parsed = parseIntakeAnswers({ ...complete, birthYear }, today)
      expect(parsed.ok ? null : parsed.error.birthYear).toBe('Enter a whole number from 1920 to 2008.')
    }
  })

  it('refuses text over its limit', () => {
    const parsed = parseIntakeAnswers({ ...complete, medications: 'x'.repeat(501) }, today)
    expect(parsed.ok ? null : parsed.error.medications).toBe('Keep this under 500 characters.')
  })

  it('refuses anything that is not an answers object', () => {
    for (const raw of [null, 'answers', [complete]]) expect(parseIntakeAnswers(raw, today)).toEqual({ ok: false, error: { answers: 'Send the answers as an object.' } })
  })

  it('parses its own output to the same answers, as a stored row is read back', () => {
    const first = parseIntakeAnswers({ ...complete, recent5k: '27:05', recent10k: '1:01:00', injuries: 'Left calf' }, today)
    if (!first.ok) throw new Error('fixture should parse')
    expect(parseIntakeAnswers(JSON.parse(JSON.stringify(first.value)), today)).toEqual(first)
    expect(parseStoredIntake(JSON.parse(JSON.stringify(first.value)), today)).toEqual(first)
  })
})

describe('the conditions checklist', () => {
  const conditionsOf = (conditions: unknown) => {
    const parsed = parseIntakeAnswers({ ...complete, conditions }, today)
    return parsed.ok ? parsed.value.conditions : parsed.error.conditions
  }

  it('takes several conditions as an array or as one comma-separated field, in the form order, once each', () => {
    expect(conditionsOf(['diabetes', 'high_blood_pressure', 'diabetes'])).toEqual(['high_blood_pressure', 'diabetes'])
    expect(conditionsOf('heart,asthma')).toEqual(['asthma', 'heart'])
  })

  it('needs at least one tick', () => {
    for (const empty of [[], '', undefined]) expect(conditionsOf(empty)).toBe('Tick at least one.')
  })

  it('keeps "None of these" and "I would rather not say" on their own', () => {
    expect(conditionsOf(['none'])).toEqual(['none'])
    expect(conditionsOf(['none', 'asthma'])).toBe('Tick "None of these" on its own, or untick it.')
    expect(conditionsOf(['undisclosed', 'diabetes'])).toBe('Tick "I would rather not say" on its own, or untick it.')
  })

  it('refuses a value it does not offer, including the retired first-form answer', () => {
    expect(conditionsOf(['asthma', 'migraine'])).toBe('Choose from the options.')
    expect(conditionsOf(['heart_or_bp'])).toBe('Choose from the options.')
  })
})

describe('parseStoredIntake', () => {
  it('reads an intake saved before the December questions, mapping its health answer and leaving the new ones null', () => {
    const parsed = parseStoredIntake(savedBeforeDecember, today)
    expect(parsed).toEqual({
      ok: true,
      value: {
        birthYear: 1990,
        goal: 'faster',
        goalDetail: 'Sub-50 10K',
        weeklyKm: 25.5,
        recent5k: 1625,
        recent10k: null,
        eventsLastYear: null,
        sleepHours: 7,
        sleepQuality: 'fair',
        nutrition: 'regular',
        nutritionNotes: null,
        alcohol: null,
        tobacco: null,
        caffeine: null,
        conditions: ['heart_or_bp'],
        healthNotes: 'Mild hypertension, on tablets',
        pastConditions: null,
        injuries: 'Left calf',
        pastInjuries: null,
        onMedication: null,
        medications: 'Amlodipine',
      },
    })
  })

  it.each([
    ['none', ['none']],
    ['other', ['other']],
    ['undisclosed', ['undisclosed']],
  ])('maps the first form answer %s to the checklist', (healthCondition, conditions) => {
    const parsed = parseStoredIntake({ ...savedBeforeDecember, healthCondition }, today)
    expect(parsed.ok && parsed.value.conditions).toEqual(conditions)
  })

  it('names the required questions the earlier intake has no answer to, so the member can be asked', () => {
    const parsed = parseStoredIntake(savedBeforeDecember, today)
    if (!parsed.ok) throw new Error('fixture should parse')
    expect(missingIntakeAnswers(parsed.value)).toEqual(['alcohol', 'tobacco', 'caffeine', 'onMedication'])
  })

  it('finds nothing missing in a complete intake', () => {
    const parsed = parseIntakeAnswers(complete, today)
    expect(parsed.ok && missingIntakeAnswers(parsed.value)).toEqual([])
  })

  it('shows the retired answer by its old label', () => {
    expect(intakeAnswerText('conditions', ['heart_or_bp'])).toBe('A heart or blood pressure condition')
  })

  it('still refuses a stored row whose original questions are broken, so it reads as no intake', () => {
    const { goal: _goal, ...withoutGoal } = savedBeforeDecember
    expect(parseStoredIntake(withoutGoal, today).ok).toBe(false)
    expect(parseStoredIntake({ ...savedBeforeDecember, healthCondition: 'migraine' }, today).ok).toBe(false)
  })

  it('does not excuse a new question that is present but empty', () => {
    const parsed = parseStoredIntake({ ...savedBeforeDecember, alcohol: '' }, today)
    expect(parsed.ok ? null : parsed.error.alcohol).toBe('Answer this question.')
  })
})

describe('parseIntakeSubmission', () => {
  it('refuses a save without consent, with the answer errors too', () => {
    const parsed = parseIntakeSubmission({ answers: { ...complete, goal: '' }, shareWithCoach: 'on' }, today)
    expect(parsed).toEqual({ ok: false, error: { goal: 'Answer this question.', consent: 'Tick the box to let ERC store your answers.' } })
  })

  it('shares with the coach only when asked', () => {
    const shared = parseIntakeSubmission({ answers: complete, consent: 'on', shareWithCoach: 'on' }, today)
    const unshared = parseIntakeSubmission({ answers: complete, consent: true }, today)
    expect([shared.ok && shared.value.shareWithCoach, unshared.ok && unshared.value.shareWithCoach]).toEqual([true, false])
  })
})

describe('showing answers', () => {
  it('writes each answer back into its form field so a saved intake re-submits unchanged', () => {
    const first = parseIntakeAnswers({ ...complete, recent10k: '1:01:00' }, today)
    if (!first.ok) throw new Error('fixture should parse')
    const fields = Object.fromEntries(INTAKE_QUESTIONS.map((q) => [q.key, intakeFieldValue(q.key, first.value[q.key as IntakeKey])]))
    expect(parseIntakeAnswers(fields, today)).toEqual(first)
  })

  it('shows a choice by its label, a number with its unit, and a checklist as a list', () => {
    expect([
      intakeAnswerText('alcohol', 'most_days'),
      intakeAnswerText('weeklyKm', 25.5),
      intakeAnswerText('injuries', null),
      intakeAnswerText('conditions', ['asthma']),
      intakeAnswerText('conditions', ['diabetes', 'asthma']),
      intakeAnswerText('conditions', ['high_blood_pressure', 'diabetes', 'thyroid']),
    ]).toEqual(['4 or more days a week', '25.5 km', null, 'Asthma', 'Diabetes and Asthma', 'High blood pressure, Diabetes, and Thyroid condition'])
  })
})
