'use server'

import type { FieldErrors } from '@erc/domain'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { ACTION_FAILED, guarded } from '@/members/guarded'
import { currentCaller, run } from '@/members/run'

export const syncStravaAction = guarded(async (_formData?: FormData): Promise<void> => {
  const caller = await currentCaller()
  if (caller.kind !== 'member') redirect('/sign-in')
  await run('syncStrava', caller, {})
  revalidatePath('/me')
})

export const disconnectStravaAction = guarded(async (_formData?: FormData): Promise<void> => {
  const caller = await currentCaller()
  if (caller.kind !== 'member') redirect('/sign-in')
  await run('disconnectStrava', caller, {})
  revalidatePath('/me')
})

export const joinStravaWaitlistAction = guarded(async (_formData?: FormData): Promise<void> => {
  const caller = await currentCaller()
  if (caller.kind !== 'member') redirect('/sign-in')
  await run('joinStravaWaitlist', caller, {})
  revalidatePath('/me')
})

/** The outcome travels back in the query string, so the form needs no client state and works without JavaScript. */
export const setHomeCityAction = guarded(async (formData: FormData): Promise<void> => {
  const caller = await currentCaller()
  if (caller.kind !== 'member') redirect('/sign-in')
  const saved = await run('setHomeCity', caller, { city: String(formData.get('city') ?? '') })
  revalidatePath('/me')
  redirect(`/me?city=${saved.ok ? 'saved' : 'invalid'}#home-city`)
})

/** The form posts the value it wants, so a second click from a stale page cannot flip sharing the wrong way. */
export const setStravaCoachSharingAction = guarded(async (formData: FormData): Promise<void> => {
  const caller = await currentCaller()
  if (caller.kind !== 'member') redirect('/sign-in')
  await run('setStravaCoachSharing', caller, { share: String(formData.get('share') ?? '') })
  revalidatePath('/me')
  redirect('/me#strava-heading')
})

export type HeartRateValues = { resting: string; max: string; threshold: string }
export type HeartRateFormState = { values: HeartRateValues; errors?: FieldErrors; notice?: string; saved?: true }

const heartRateValuesOf = (form: FormData): HeartRateValues => ({
  resting: String(form.get('resting') ?? '').trim(),
  max: String(form.get('max') ?? '').trim(),
  threshold: String(form.get('threshold') ?? '').trim(),
})

export const saveHeartRateAction = guarded(
  async (_previous: HeartRateFormState, form: FormData): Promise<HeartRateFormState> => {
    const values = heartRateValuesOf(form)
    const caller = await currentCaller()
    if (caller.kind !== 'member') redirect('/sign-in')
    const saved = await run('saveHeartRate', caller, values)
    if (!saved.ok) return saved.error.code === 'invalid' && saved.error.fields ? { values, errors: saved.error.fields } : { values, notice: saved.error.message }
    revalidatePath('/me')
    return { values, saved: true }
  },
  (_previous, form) => ({ values: heartRateValuesOf(form), notice: ACTION_FAILED }),
)
