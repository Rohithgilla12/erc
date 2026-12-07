import type { MyCoachingView } from '@erc/contract'
import { CLUB_TIME_ZONE, INTAKE_QUESTIONS, intakeFieldValue, missingIntakeAnswers, type IntakeKey } from '@erc/domain'
import type { Metadata } from 'next'
import React from 'react'

import { requireMember, run, viewerHomeCity } from '@/members/run'

import { CityOptions } from '../../races/_components/near'

import { clearIntakeAction } from './actions'
import { IntakeAnswersList } from './intake-answers'
import { IntakeForm } from './intake-form'
import { INTAKE_PURPOSE } from './sections'

import '../members.css'
import './intake.css'

export const metadata: Metadata = { title: 'Intake', robots: { index: false, follow: false } }

type Props = { searchParams: Promise<{ cleared?: string; edit?: string; saved?: string }> }

const clubDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: CLUB_TIME_ZONE })

const SHARING_ENDS = 'Sharing turns off whenever coaching ends, so a later coach sees them only if you tick this again.'

const shareNoteOf = (coaching: MyCoachingView | null): string => {
  const coach = coaching?.coach?.name
  if (coaching?.link?.state === 'active' && coach) return `${coach} reads them while they coach you and this is ticked. Untick it to hide them straight away. ${SHARING_ENDS}`
  if (coaching?.link?.state === 'requested' && coach) return `${coach} can read them once they accept your request, while this is ticked. ${SHARING_ENDS}`
  return `You have no coach yet. Once a coach accepts you, they can read your answers while this is ticked. ${SHARING_ENDS}`
}

/**
 * The intake is filled in once, when a member joins: until then /me asks for it. Once saved, this page shows the
 * answers read-only, with "Update my answers" for a change in health, so nothing is retaken by accident.
 */
export default async function IntakePage({ searchParams }: Props) {
  const caller = await requireMember('/me/intake')
  const { cleared, edit, saved: justSaved } = await searchParams
  const [intake, coaching, homeCity] = await Promise.all([run('myIntake', caller, {}), run('myCoaching', caller, {}), viewerHomeCity()])

  if (!intake.ok) {
    return (
      <div className="page member-page">
        <h1>Intake</h1>
        <p className="member-alert" role="alert">
          {intake.error.message}
        </p>
      </div>
    )
  }

  const saved = intake.data
  const editing = saved !== null && edit === '1'
  const missing = saved ? missingIntakeAnswers(saved.answers) : []

  return (
    <div className="page member-page">
      <header>
        <p>
          <a href="/me">&larr; Back to my running</a>
        </p>
        <h1>Intake</h1>
        <p className="member-lede">
          {saved
            ? 'Your answers from when you joined. Update them whenever your running or your health changes.'
            : 'A one-time set of questions for when you join: your running, how you recover, your habits, and your health. It takes about five minutes.'}
        </p>
        <p className="intake-purpose">{INTAKE_PURPOSE}</p>
      </header>

      {cleared && !saved ? (
        <p className="member-saved" role="status">
          Your intake is deleted from the site at once, and from our backups as they are replaced.
        </p>
      ) : null}

      {saved && !editing ? (
        <>
          {justSaved ? (
            <p className="member-saved" role="status">
              Saved. {saved.shareWithCoach ? 'Your coach can read these answers.' : 'Only you can read these answers.'}
            </p>
          ) : null}
          <p className="member-note">
            Last updated {clubDay.format(new Date(saved.updatedAt))}. {saved.shareWithCoach ? 'Shared with your coach.' : 'Not shared with a coach.'}
          </p>
          {missing.length > 0 ? (
            <p className="member-alert" role="status">
              ERC has added {missing.length === 1 ? 'a question' : `${missing.length} questions`} since you filled this in. Update your answers to
              complete it.
            </p>
          ) : null}
          <p className="member-row">
            <a className="button" href="/me/intake?edit=1#intake-form">
              Update my answers
            </a>
          </p>
          <section aria-labelledby="intake-summary">
            <h2 id="intake-summary" className="visually-hidden">
              Your answers
            </h2>
            <IntakeAnswersList answers={saved.answers} homeCity={homeCity?.name ?? null} />
          </section>

          <section className="intake-delete" aria-labelledby="intake-delete">
            <h2 id="intake-delete">Delete your intake</h2>
            <p className="member-note">This removes every answer at once, for you and your coach. You can fill it in again later.</p>
            <form action={clearIntakeAction}>
              <button className="button button-danger" type="submit">
                Delete my intake
              </button>
            </form>
          </section>
        </>
      ) : (
        <IntakeForm
          key={cleared ?? 'form'}
          initial={{
            values: Object.fromEntries(INTAKE_QUESTIONS.map((q) => [q.key, saved ? intakeFieldValue(q.key, saved.answers[q.key as IntakeKey]) : ''])),
            homeCity: homeCity?.slug ?? '',
            shareWithCoach: saved?.shareWithCoach ?? false,
            consent: false,
            editing,
          }}
          shareNote={shareNoteOf(coaching.ok ? coaching.data : null)}
          cityOptions={<CityOptions placeholder="Choose your city" />}
        />
      )}
    </div>
  )
}
