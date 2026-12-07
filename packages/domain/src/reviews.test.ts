import { describe, expect, it } from 'vitest'

import {
  parseAnswerQuestion,
  parseAskQuestion,
  parseShoeCategory,
  parseShoeSupport,
  parseWriteReview,
  shoeSpecRows,
  shoeSummary,
  subjectKeyOf,
  type Id,
  type LocalDate,
  type ShoeSpecs,
} from './index'

const today = '2026-11-27' as LocalDate
const shoeReview = { subjectKind: 'shoes', subjectId: '4', rating: '5', title: '  Soft   and light ', body: 'Good for easy days.' }

describe('parseWriteReview', () => {
  it('reads a new shoe review with its kilometres', () => {
    expect(parseWriteReview({ ...shoeReview, kmRun: '320' }, today)).toEqual({
      ok: true,
      value: { review: null, draft: { rating: 5, title: 'Soft and light', body: 'Good for easy days.', subject: { kind: 'shoes', id: 4 }, kmRun: 320 } },
    })
  })

  it('reads an edit of a race review with the year run, and ignores kilometres sent for a race', () => {
    const parsed = parseWriteReview({ subjectKind: 'races', subjectId: 9, review: '12', rating: 3, title: 'Hot', body: 'Start early.', yearRun: '2025', kmRun: '40' }, today)
    expect(parsed).toEqual({ ok: true, value: { review: 12, draft: { rating: 3, title: 'Hot', body: 'Start early.', subject: { kind: 'races', id: 9 }, yearRun: 2025 } } })
  })

  it('keeps paragraph breaks in the body but collapses runs of blank lines and spaces', () => {
    const parsed = parseWriteReview({ ...shoeReview, body: 'One.\r\n\r\n\r\n\r\nTwo   words.' }, today)
    expect(parsed.ok && parsed.value.draft.body).toBe('One.\n\nTwo words.')
  })

  it('refuses an unknown subject kind before anything else', () => {
    expect(parseWriteReview({ ...shoeReview, subjectKind: 'coaches' }, today)).toEqual({ ok: false, error: { subjectKind: 'Choose a shoe or a race to review.' } })
  })

  it('names every bad field at once', () => {
    const parsed = parseWriteReview({ subjectKind: 'races', subjectId: '0', rating: '6', title: '', body: 'x'.repeat(2001), yearRun: '2027' }, today)
    expect(parsed.ok ? [] : Object.keys(parsed.error).sort()).toEqual(['body', 'rating', 'subjectId', 'title', 'yearRun'])
  })

  it.each(['0', '1.5', ' ', 'five'])('refuses a rating of %j', (rating) => {
    expect(parseWriteReview({ ...shoeReview, rating }, today).ok).toBe(false)
  })

  it('refuses more kilometres than a shoe lasts', () => {
    expect(parseWriteReview({ ...shoeReview, kmRun: '5001' }, today)).toEqual({ ok: false, error: { kmRun: 'Enter whole kilometres from 0 to 5000.' } })
  })
})

describe('questions and answers', () => {
  it('reads a question about a race', () => {
    expect(parseAskQuestion({ race: '7', text: 'Is there a bag drop?' })).toEqual({ ok: true, value: { race: 7, text: 'Is there a bag drop?' } })
  })

  it('refuses an empty question and an over-long answer', () => {
    expect(parseAskQuestion({ race: '7', text: '   ' }).ok).toBe(false)
    expect(parseAnswerQuestion({ question: '3', answer: 'y'.repeat(2001) }).ok).toBe(false)
  })
})

describe('subjects and categories', () => {
  it('keys a subject by kind and id, so a shoe and a race with the same id never collide', () => {
    expect([subjectKeyOf({ kind: 'shoes', id: 3 as Id<'shoes'> }), subjectKeyOf({ kind: 'races', id: 3 as Id<'races'> })]).toEqual(['shoes:3', 'races:3'])
  })

  it('reads a known shoe category and nothing else', () => {
    expect([parseShoeCategory('trail'), parseShoeCategory(['racing']), parseShoeCategory('sandals'), parseShoeCategory(undefined)]).toEqual(['trail', 'racing', null, null])
  })
})

describe('shoe specs', () => {
  const none: ShoeSpecs = { currentVersion: null, support: null, weightGrams: null, dropMm: null, heelStackMm: null, forefootStackMm: null, plate: null }

  it('reads a known support type and nothing else', () => {
    expect([parseShoeSupport('stability'), parseShoeSupport(['neutral']), parseShoeSupport('motion-control'), parseShoeSupport(undefined)]).toEqual(['stability', 'neutral', null, null])
  })

  it('lists every known spec in reading order', () => {
    const specs: ShoeSpecs = { currentVersion: 'Novablast 6', support: 'neutral', weightGrams: 249, dropMm: 8, heelStackMm: 41.5, forefootStackMm: 33.5, plate: 'none' }
    expect(shoeSpecRows(specs)).toEqual([
      { label: 'Current version', value: 'Novablast 6' },
      { label: 'Support', value: 'Neutral' },
      { label: 'Weight', value: "249 g (men's US 9)" },
      { label: 'Heel-to-toe drop', value: '8 mm' },
      { label: 'Stack height', value: '41.5 mm heel, 33.5 mm forefoot' },
      { label: 'Plate', value: 'No plate' },
    ])
  })

  it('leaves out what is unknown, so a shoe without specs has no rows', () => {
    expect(shoeSpecRows(none)).toEqual([])
    expect(shoeSpecRows({ ...none, heelStackMm: 39, plate: 'carbon' })).toEqual([
      { label: 'Stack height', value: '39 mm heel' },
      { label: 'Plate', value: 'Carbon plate' },
    ])
  })

  it('keeps a zero drop, which is a real value', () => {
    expect(shoeSummary({ support: null, weightGrams: null, dropMm: 0 })).toEqual(['0 mm drop'])
  })

  it('summarises support, weight and drop for the list', () => {
    expect(shoeSummary({ support: 'stability', weightGrams: 298, dropMm: 8.2 })).toEqual(['Stability', '298 g', '8.2 mm drop'])
    expect(shoeSummary(none)).toEqual([])
  })
})
