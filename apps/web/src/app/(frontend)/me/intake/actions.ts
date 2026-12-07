'use server'

import { INTAKE_QUESTIONS, parseHomeCity, type FieldErrors } from '@erc/domain'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { fieldsOf } from '@/content/form-fields'
import { ACTION_FAILED, guarded } from '@/members/guarded'
import { currentCaller, run } from '@/members/run'

/** What was typed, so a refusal shows it again. Consent is never carried over a save: each save asks for it. */
export type IntakeFormState = {
  values: Readonly<Record<string, string>>
  homeCity: string
  shareWithCoach: boolean
  consent: boolean
  /** True when changing a saved intake, so the form offers a way back to the summary. */
  editing: boolean
  errors?: FieldErrors
  notice?: string
}

// Only question fields become answers: a form post also carries the framework's own hidden fields. A checklist posts
// one field per ticked box, which travels on as one comma-separated value.
const typedState = (form: FormData, editing: boolean): IntakeFormState => {
  const fields = fieldsOf(form)
  return {
    values: Object.fromEntries(
      INTAKE_QUESTIONS.map((q) => [q.key, q.kind === 'multi' ? form.getAll(q.key).filter((v): v is string => typeof v === 'string').join(',') : (fields[q.key] ?? '')]),
    ),
    homeCity: fields.homeCity ?? '',
    shareWithCoach: fields.shareWithCoach === 'on',
    consent: fields.consent === 'on',
    editing,
  }
}

export const saveIntakeAction = guarded(async (previous: IntakeFormState, form: FormData): Promise<IntakeFormState> => {
  const caller = await currentCaller()
  if (caller.kind !== 'member') redirect('/sign-in?next=/me/intake')
  const state = typedState(form, previous.editing)
  const fields = fieldsOf(form)
  // The select offers only listed cities, so this refuses a tampered post before anything is saved.
  if (!parseHomeCity({ city: state.homeCity }).ok) return { ...state, errors: { homeCity: 'Choose a city from the list.' } }
  const done = await run('saveIntake', caller, { answers: state.values, consent: fields.consent ?? '', shareWithCoach: fields.shareWithCoach ?? '' })
  if (!done.ok) {
    const { error } = done
    return error.code === 'invalid' ? { ...state, ...(error.fields ? { errors: error.fields } : {}) } : { ...state, notice: error.message }
  }
  await run('setHomeCity', caller, { city: state.homeCity })
  revalidatePath('/me/intake')
  revalidatePath('/me')
  redirect('/me/intake?saved=1')
}, (previous, form) => ({ ...typedState(form, previous.editing), notice: ACTION_FAILED }))

export const clearIntakeAction = guarded(async (_form: FormData): Promise<void> => {
  const caller = await currentCaller()
  if (caller.kind !== 'member') redirect('/sign-in?next=/me/intake')
  await run('clearIntake', caller, {})
  revalidatePath('/me/intake')
  // A fresh value each time remounts the form, so answers typed before the delete do not linger in its state.
  redirect(`/me/intake?cleared=${Date.now()}`)
})
