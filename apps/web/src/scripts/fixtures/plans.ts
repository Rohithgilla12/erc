/**
 * The club's first three training plans, written for Indian club runners: easy by default, a lighter week every third
 * or fourth week, and weekly running time that grows by about 10% at most once there is enough of it to measure.
 * Durations are whole sessions; a run/walk session's warm-up and cool-down walks come on top. Text stays ASCII
 * because the same words go into the printable PDF.
 */
import { SESSION_INTENSITY_LABELS, type PlanLevel, type SessionIntensity, type WeekDay } from '@erc/domain'

import { planPdf, type PdfBlock, type PdfReference } from './plan-pdf'

export type FixtureTarget = { kind: 'duration'; minutes: number } | { kind: 'distance'; km: number } | { kind: 'none' }
export type FixtureSession = { day: WeekDay; title: string; intensity: SessionIntensity; target: FixtureTarget; notes: string }
export type FixtureWeek = { focus: string; sessions: FixtureSession[] }

export type FixturePlan = {
  title: string
  slug: string
  goal: '5k' | '10k' | 'half'
  level: PlanLevel
  prerequisites: string
  audience: string
  overview: PdfBlock[]
  weeks: FixtureWeek[]
  strength: PdfBlock[]
  recovery: PdfBlock[]
  seoDescription: string
  pdf: { slug: string; title: string; description: string }
  /** Sources for the health and progression advice, shown under the plan and at the end of its PDF. */
  references: readonly PdfReference[]
}

const h = (text: string): PdfBlock => ({ kind: 'heading', text })
const p = (text: string): PdfBlock => ({ kind: 'paragraph', text })
const ul = (...items: string[]): PdfBlock => ({ kind: 'list', items })

const minutes = (count: number): FixtureTarget => ({ kind: 'duration', minutes: count })
const km = (count: number): FixtureTarget => ({ kind: 'distance', km: count })

const run = (day: WeekDay, title: string, intensity: SessionIntensity, target: FixtureTarget, notes: string): FixtureSession => ({
  day,
  title,
  intensity,
  target,
  notes,
})

const EFFORT: PdfBlock[] = [
  h('How hard to run'),
  ul(
    'Easy: you can talk in full sentences. Most of every week is easy, and it should feel almost too slow.',
    'Steady: you can still talk, but in short sentences. Comfortable, not a struggle.',
    'Tempo: comfortably hard. You can say a few words at a time. Only ever in short blocks with easy running either side.',
  ),
  p('Judge effort by breathing and the talk test, not pace. Heat, humidity, hills, and a poor night of sleep all make the same pace harder, and that is fine.'),
]

const HEAT: PdfBlock[] = [
  h('Running in the heat'),
  ul(
    'Run early. In most Indian cities that means finishing before about 8 am for much of the year; after sunset is the next best choice.',
    'On hot or humid days, slow down, add walk breaks, or cut the session short. Effort matters more than the minutes on the clock.',
    'Drink through the day, not only around runs. Pale straw-coloured urine is a good sign. For runs over 45 minutes, carry water, and in heavy sweating add an electrolyte drink or oral rehydration solution.',
    'Stop, find shade, and cool down if you get a headache, dizziness, nausea, cramps, or feel unusually tired in the heat. Get emergency help for confusion, a fast heartbeat, or if you still feel unwell after 30 minutes of resting in the shade, cooling down, and drinking.',
    'In the monsoon, avoid waterlogged and unlit roads and wear something bright. On days of very poor air quality, rest or train indoors.',
  ),
]

const DOCTOR: PdfBlock[] = [
  h('See a doctor before you start if'),
  ul(
    'you have a heart condition, or have been told to exercise only with medical advice',
    'you have had chest pain, fainting, or unusual breathlessness, at rest or during exercise',
    'you have high blood pressure, diabetes, asthma, or another long-term condition',
    'you are pregnant or have recently given birth',
    'you take regular medication, or are coming back from an illness, injury, or operation',
    'a close relative died suddenly of a heart problem before the age of 50',
    'you are over 40 and have not exercised regularly for some time',
  ),
  p('Most of this list follows the PAR-Q+ screening questionnaire; the family history and age items are extra caution from ERC coaches. Whatever your health, stop at once and get medical help if you feel chest pain or tightness, a racing or irregular heartbeat, faintness, or confusion during a run.'),
]

const RULES = (lighterWeeks: string): PdfBlock[] => [
  h('The rules of the plan'),
  ul(
    'Leave at least one day between runs. The day numbers are a suggestion; keep the order and the rest days.',
    `Weeks ${lighterWeeks} are lighter on purpose. Many coaches plan lighter weeks like these to let tiredness clear; take them as written, even if you feel good.`,
    'If a week felt hard, repeat it. Finishing a week later than planned costs nothing.',
    'Never make up a missed session by doubling up. Carry on with the plan; if you miss a whole week, repeat the week before it.',
  ),
]

const STRENGTH_BASICS = (rounds: string): PdfBlock[] => [
  p('Strength work may help your muscles and tendons cope with the load of running. In a review of trials across many sports, strength training cut injuries to less than a third, while stretching made no clear difference. It needs no gym and no equipment.'),
  h('The routine'),
  ul(
    'Squats to a chair: sit back until you touch the chair, then stand. 10 to 12.',
    'Glute bridges: lying on your back, knees bent, lift your hips and squeeze. 12 to 15.',
    'Calf raises on a step: up on both feet, slowly down. 15, then 10 with the knees bent.',
    'Step-ups onto a sturdy step or low bench: 8 to 10 each leg.',
    'Split squats: one foot forward, lower the back knee towards the floor. 8 each leg.',
    'Plank on the forearms: 20 to 40 seconds. Side plank: 15 to 30 seconds each side.',
    'Single-leg balance, eyes open then closed: 30 seconds each leg.',
  ),
  p(rounds),
  p('Move slowly and with control. Effort is fine; pain is not. Stop any exercise that hurts and try an easier version, or leave it out and ask a coach.'),
]

const RECOVERY_BASICS: PdfBlock[] = [
  ul(
    'Sleep is a big part of recovery. Experts recommend seven to nine hours a night for adults; protect it, especially before long runs.',
    'Rest days are part of the plan, not a gap in it. A gentle walk, yoga, or stretching is fine; another run is not.',
    'Eat a proper meal or snack with carbohydrate and some protein within a couple of hours of running, such as idli and sambar, poha with peanuts, curd rice, or eggs and toast.',
    'Rehydrate after every run. If you finish heavily sweat-soaked, add salt or an electrolyte drink, not just plain water.',
  ),
  h('Soreness or injury?'),
  p('Some muscle soreness for a day or two after a new or longer session is normal. Pain that is sharp, sits in one spot, gets worse as you run, or makes you change how you run is not. Stop, rest for a few days, and if it is no better, see a physiotherapist or doctor before running again.'),
  h('When you are unwell'),
  p('A common rule of thumb: with a mild cold above the neck, an easy, shorter run may be fine. With a fever, chest symptoms, body aches, or an upset stomach, do not run. After an illness, restart a week or two back in the plan.'),
]

const runWalk = (runMinutes: number, walkMinutes: number, repeats: number, day: WeekDay) =>
  run(
    day,
    `Run ${runMinutes} min, walk ${walkMinutes} min, ${repeats} times`,
    'easy',
    minutes((runMinutes + walkMinutes) * repeats),
    'Walk briskly for 5 minutes before and after. Run slowly enough to talk.',
  )

const couchStrength = run(
  4,
  'Strength and balance',
  'strength',
  minutes(15),
  'The routine in the strength section, two rounds.',
)

const runWalkWeek = (focus: string, runMinutes: number, walkMinutes: number, repeats: number): FixtureWeek => ({
  focus,
  sessions: [
    runWalk(runMinutes, walkMinutes, repeats, 1),
    runWalk(runMinutes, walkMinutes, repeats, 3),
    couchStrength,
    runWalk(runMinutes, walkMinutes, repeats, 6),
  ],
})

/** Sources shared by every plan: screening, effort, heat, fluids, strength, progression, sleep, and fuel. */
const PLAN_REFERENCES: readonly PdfReference[] = [
  {
    title: 'PAR-Q+: The Physical Activity Readiness Questionnaire for Everyone',
    url: 'https://eparmedx.com/wp-content/uploads/2025/01/PARQPlus2025Fillable.pdf',
    publisher: 'PAR-Q+ Collaboration (2025)',
  },
  {
    title: 'How to Measure Physical Activity Intensity',
    url: 'https://www.cdc.gov/physical-activity-basics/measuring/index.html',
    publisher: 'Centers for Disease Control and Prevention',
  },
  { title: 'Heat exhaustion and heatstroke', url: 'https://www.nhs.uk/conditions/heat-exhaustion-heatstroke/', publisher: 'NHS' },
  {
    title: "National Athletic Trainers' Association position statement: fluid replacement for the physically active",
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5634236/',
    publisher: 'Journal of Athletic Training (2017)',
  },
  {
    title: 'The effectiveness of exercise interventions to prevent sports injuries: a systematic review and meta-analysis of randomised controlled trials',
    url: 'https://pubmed.ncbi.nlm.nih.gov/24100287/',
    publisher: 'British Journal of Sports Medicine (2014)',
  },
  {
    title: 'No effect of a graded training program on the number of running-related injuries in novice runners: a randomized controlled trial',
    url: 'https://pubmed.ncbi.nlm.nih.gov/17940147/',
    publisher: 'American Journal of Sports Medicine (2008)',
  },
  { title: 'How Much Sleep Is Enough?', url: 'https://www.nhlbi.nih.gov/health/sleep/how-much-sleep', publisher: 'National Heart, Lung, and Blood Institute' },
  {
    title: 'International society of sports nutrition position stand: nutrient timing',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5596471/',
    publisher: 'Journal of the International Society of Sports Nutrition (2017)',
  },
]

/**
 * Wording changed after the plans first went live, as [now, before] pairs of text within a block. Putting each `now`
 * back to `before` gives the text publish-plans.ts first wrote, which is how update-plan-references.ts tells a plan
 * staff have not touched from one they have edited.
 */
export const EARLIER_PLAN_WORDING: readonly (readonly [now: string, before: string])[] = [
  [
    'cramps, or feel unusually tired in the heat. Get emergency help for confusion, a fast heartbeat, or if you still feel unwell after 30 minutes of resting in the shade, cooling down, and drinking.',
    'chills or goosebumps in the heat, or feel confused. Get medical help if you do not improve quickly.',
  ],
  ['Most of this list follows the PAR-Q+ screening questionnaire; the family history and age items are extra caution from ERC coaches. ', ''],
  [
    'Many coaches plan lighter weeks like these to let tiredness clear; take them as written, even if you feel good.',
    'Take them as written, even if you feel good: that is when the training sinks in.',
  ],
  [
    'Strength work may help your muscles and tendons cope with the load of running. In a review of trials across many sports, strength training cut injuries to less than a third, while stretching made no clear difference.',
    'Strength work makes running easier on your joints and tendons, and is one of the best defences against the common running injuries.',
  ],
  [
    'Sleep is a big part of recovery. Experts recommend seven to nine hours a night for adults; protect it, especially before long runs.',
    'Sleep is the most effective recovery there is. Aim for seven to nine hours, and protect it before long runs.',
  ],
  ['A common rule of thumb: with a mild cold above the neck, an easy, shorter run may be fine.', 'With a mild cold above the neck, an easy, shorter run is usually fine.'],
  [', a cautious coaching habit rather than a proven way to avoid injury', ''],
]

const couchTo5k: FixturePlan = {
  title: 'Couch to 5K',
  slug: 'couch-to-5k',
  goal: '5k',
  level: 'beginner',
  prerequisites: 'Able to walk briskly for 30 minutes without stopping. No running experience needed.',
  audience:
    'New runners, and people coming back after a long break, who want to run 5 km over eight weeks with three short run/walk sessions a week.',
  overview: [
    p('This plan takes you from walking to running 5 km in eight weeks. Every session mixes short spells of easy running with walking, and the running spells grow a little each week while the walks stay the same. By week 7 you run for 20 minutes without stopping, and week 8 ends with your first 5K.'),
    p('Each week has three run/walk sessions and one short strength session. The times in the plan are the run/walk part; walk briskly for 5 minutes before and after every session. The running time grows faster than 10% a week here because it starts so small, and the walks carry most of the load. If any week feels too hard, repeat it.'),
    ...RULES('4'),
    ...EFFORT,
    ...HEAT,
    ...DOCTOR,
  ],
  weeks: [
    runWalkWeek('Get moving: 1-minute runs', 1, 2, 8),
    runWalkWeek('Build to 2-minute runs', 2, 2, 6),
    runWalkWeek('Build to 3-minute runs', 3, 2, 5),
    runWalkWeek('A lighter week', 3, 2, 4),
    runWalkWeek('Build to 5-minute runs', 5, 2, 4),
    runWalkWeek('Build to 8-minute runs', 8, 2, 3),
    {
      focus: 'Build to 20 minutes without stopping',
      sessions: [
        runWalk(12, 2, 2, 1),
        run(3, 'Run 15 min, walk 2 min, run 10 min', 'easy', minutes(27), 'Walk briskly for 5 minutes before and after. Slow down rather than stop.'),
        couchStrength,
        run(6, 'Run 20 min without stopping', 'easy', minutes(20), 'Your first continuous run. Start slower than feels necessary.'),
      ],
    },
    {
      focus: 'Your first 5K',
      sessions: [
        run(1, 'Easy run', 'easy', minutes(25), 'Continuous easy running. Walk for a minute if you need to, then carry on.'),
        run(3, 'Short easy run', 'easy', minutes(15), 'Short and relaxed, to stay fresh for the 5K.'),
        run(
          6,
          '5K run',
          'steady',
          km(5),
          'Pick a flat, familiar route, or a free timed community run. Start easy, and take walk breaks whenever you want them. Finishing is the goal.',
        ),
      ],
    },
  ],
  strength: STRENGTH_BASICS(
    'Do two rounds once a week, on day 4. When two rounds feel easy, add a third, or add a second strength session on a rest day.',
  ),
  recovery: RECOVERY_BASICS,
  references: PLAN_REFERENCES,
  seoDescription: 'A free eight-week run/walk plan from walking to your first 5K, with three short sessions a week and advice for running in Indian heat.',
  pdf: {
    slug: 'couch-to-5k-plan-pdf',
    title: 'Couch to 5K plan, printable',
    description: 'The eight-week Couch to 5K plan on A4: every session week by week, with the effort guide, heat advice, and strength routine.',
  },
}

type TenKWeek = { focus: string; easy: number; second: { minutes: number; kind: 'easy' | 'strides' | 'steady'; steady?: number }; long: number }

const secondRun = (day: WeekDay, second: TenKWeek['second']): FixtureSession => {
  switch (second.kind) {
    case 'easy':
      return run(day, 'Easy run', 'easy', minutes(second.minutes), 'Conversational pace throughout.')
    case 'strides':
      return run(
        day,
        'Easy run with strides',
        'easy',
        minutes(second.minutes),
        'Easy running, then 4 strides: 20 seconds of quick, relaxed running, with a minute of walking or jogging between. Not a sprint.',
      )
    case 'steady': {
      const steady = second.steady ?? 0
      const either = (second.minutes - steady) / 2
      return run(
        day,
        `Easy run with ${steady} min steady`,
        'steady',
        minutes(second.minutes),
        `${either} min easy, ${steady} min at steady effort, ${either} min easy. Steady means short sentences, not a race.`,
      )
    }
  }
}

const tenKWeek = ({ focus, easy, second, long }: TenKWeek): FixtureWeek => ({
  focus,
  sessions: [
    run(2, 'Easy run', 'easy', minutes(easy), 'Conversational pace throughout.'),
    secondRun(4, second),
    run(5, 'Strength', 'strength', minutes(20), 'The routine in the strength section, two or three rounds.'),
    run(7, 'Long run', 'long', minutes(long), 'Slow and even, slower than your easy runs if anything. Carry water and start early.'),
  ],
})

const first10k: FixturePlan = {
  title: 'First 10K',
  slug: 'first-10k',
  goal: '10k',
  level: 'beginner',
  prerequisites: 'Able to run 30 minutes without stopping, and running two or three times a week for at least a month.',
  audience:
    'Runners who can already run for half an hour and want to finish their first 10K comfortably, over ten weeks with three runs and one strength session a week.',
  overview: [
    p('This plan builds you from 30 minutes of running to a comfortable 10K in ten weeks. The long run grows from 35 to 70 minutes, which covers the 10K distance at an easy pace for most runners, so race day holds no surprises.'),
    p('Each week has an easy run, a second run that brings in a little steady running from week 5, one strength session, and a long run. Everything is set by time, not pace, so the plan works in any weather. Weekly running time grows by about 10% at most, a cautious coaching habit rather than a proven way to avoid injury, and weeks 4 and 7 step back to let your body catch up.'),
    ...RULES('4 and 7'),
    ...EFFORT,
    ...HEAT,
    ...DOCTOR,
  ],
  weeks: [
    ...(
      [
        { focus: 'Settle into three runs a week', easy: 30, second: { minutes: 25, kind: 'easy' }, long: 35 },
        { focus: 'Long run to 40 minutes', easy: 30, second: { minutes: 30, kind: 'easy' }, long: 40 },
        { focus: 'Long run to 45 minutes', easy: 35, second: { minutes: 30, kind: 'strides' }, long: 45 },
        { focus: 'A lighter week', easy: 30, second: { minutes: 25, kind: 'easy' }, long: 35 },
        { focus: 'First steady running', easy: 35, second: { minutes: 35, kind: 'steady', steady: 15 }, long: 50 },
        { focus: 'Long run to 55 minutes', easy: 40, second: { minutes: 35, kind: 'steady', steady: 15 }, long: 55 },
        { focus: 'A lighter week', easy: 30, second: { minutes: 30, kind: 'strides' }, long: 40 },
        { focus: 'Long run to an hour', easy: 40, second: { minutes: 40, kind: 'steady', steady: 20 }, long: 60 },
        { focus: 'Long run to 70 minutes', easy: 40, second: { minutes: 40, kind: 'steady', steady: 20 }, long: 70 },
      ] satisfies TenKWeek[]
    ).map(tenKWeek),
    {
      focus: 'Race week: your first 10K',
      sessions: [
        secondRun(2, { minutes: 30, kind: 'strides' }),
        run(4, 'Short easy run', 'easy', minutes(20), 'Easy and short. No strength work this week.'),
        run(
          7,
          '10K',
          'steady',
          km(10),
          'Start slower than you think you should for the first 2 km, then settle into a steady effort. Drink at the water stations.',
        ),
      ],
    },
  ],
  strength: STRENGTH_BASICS(
    'Do two rounds on day 5, building to three rounds by week 4. Keep strength away from the day before the long run. No strength work in race week.',
  ),
  recovery: RECOVERY_BASICS,
  references: PLAN_REFERENCES,
  seoDescription: 'A free ten-week plan from 30 minutes of running to your first 10K: three runs and one strength session a week, built for Indian heat.',
  pdf: {
    slug: 'first-10k-plan-pdf',
    title: 'First 10K plan, printable',
    description: 'The ten-week First 10K plan on A4: every session week by week, with the effort guide, heat advice, and strength routine.',
  },
}

type HalfQuality =
  | { kind: 'steady'; minutes: number; steady: number }
  | { kind: 'tempo'; minutes: number; repeats: number; tempo: number; jog: number }
  | { kind: 'strides'; minutes: number }

const halfQuality = (day: WeekDay, quality: HalfQuality): FixtureSession => {
  switch (quality.kind) {
    case 'steady':
      return secondRun(day, quality)
    case 'strides':
      return secondRun(day, quality)
    case 'tempo':
      return run(
        day,
        `Tempo, ${quality.repeats} x ${quality.tempo} min`,
        'tempo',
        minutes(quality.minutes),
        `15 min easy, then ${quality.repeats} x ${quality.tempo} min at tempo effort with ${quality.jog} min of easy jogging between, then easy running to finish. On a hot day, run the blocks at steady effort instead.`,
      )
  }
}

type HalfWeek = { focus: string; easy: number; quality: HalfQuality; long: number; strength: 'full' | 'short' }

const halfWeek = ({ focus, easy, quality, long, strength }: HalfWeek): FixtureWeek => ({
  focus,
  sessions: [
    run(2, 'Easy run', 'easy', minutes(easy), 'Conversational pace throughout.'),
    halfQuality(4, quality),
    strength === 'full'
      ? run(5, 'Strength', 'strength', minutes(25), 'The routine in the strength section, three rounds.')
      : run(5, 'Strength, short', 'strength', minutes(15), 'Two easy rounds, to stay fresh for the race.'),
    run(
      7,
      'Long run',
      'long',
      minutes(long),
      long >= 90
        ? 'Easy pace. Carry water and drink every 15 to 20 minutes, and practise taking a gel, banana, or dates after the first hour.'
        : 'Easy pace, even a little slower than your easy runs. Carry water and start early.',
    ),
  ],
})

const firstHalf: FixturePlan = {
  title: 'First half marathon',
  slug: 'first-half-marathon',
  goal: 'half',
  level: 'intermediate',
  prerequisites:
    'Running three times a week for at least two months, and able to run for an hour without stopping, or to finish a 10K comfortably.',
  audience:
    'Runners with a 10K or an hour of running behind them who want to finish their first half marathon strongly, over twelve weeks with three runs and one strength session a week.',
  overview: [
    p('This plan takes you from an hour of running to the 21.1 km of a half marathon in twelve weeks. The long run is the heart of it, growing from one hour to two, with a little tempo running in the middle of the week to make race pace feel easier.'),
    p('Each week has an easy run, a steady or tempo run, one strength session, and a long run. Everything is set by time, not pace, so the plan works through Indian summers and monsoons alike. Weekly running time grows by about 10% at most, a cautious coaching habit rather than a proven way to avoid injury; weeks 4 and 8 are lighter, and the last two weeks taper so you start the race fresh.'),
    ...RULES('4 and 8'),
    ...EFFORT,
    h('Fuel and drink on long runs'),
    p('From the 90-minute long runs on, practise what you will do on race day: drink every 15 to 20 minutes, and take some carbohydrate, such as a gel, a banana, or a few dates, every 40 to 45 minutes after the first hour. Never try a new food, drink, or pair of shoes on race day.'),
    ...HEAT,
    ...DOCTOR,
  ],
  weeks: [
    ...(
      [
        { focus: 'Long run to an hour', easy: 40, quality: { kind: 'steady', minutes: 40, steady: 20 }, long: 60, strength: 'full' },
        { focus: 'Long run to 65 minutes', easy: 40, quality: { kind: 'steady', minutes: 40, steady: 20 }, long: 65, strength: 'full' },
        { focus: 'First tempo running', easy: 45, quality: { kind: 'tempo', minutes: 45, repeats: 3, tempo: 5, jog: 2 }, long: 70, strength: 'full' },
        { focus: 'A lighter week', easy: 35, quality: { kind: 'strides', minutes: 35 }, long: 50, strength: 'full' },
        { focus: 'Long run to 80 minutes', easy: 45, quality: { kind: 'tempo', minutes: 45, repeats: 3, tempo: 6, jog: 2 }, long: 80, strength: 'full' },
        { focus: 'Long run to 90 minutes', easy: 45, quality: { kind: 'steady', minutes: 50, steady: 30 }, long: 90, strength: 'full' },
        { focus: 'Long run to 100 minutes', easy: 50, quality: { kind: 'tempo', minutes: 50, repeats: 3, tempo: 8, jog: 2 }, long: 100, strength: 'full' },
        { focus: 'A lighter week', easy: 40, quality: { kind: 'strides', minutes: 35 }, long: 70, strength: 'full' },
        { focus: 'Long run to 110 minutes', easy: 50, quality: { kind: 'tempo', minutes: 50, repeats: 2, tempo: 12, jog: 3 }, long: 110, strength: 'full' },
        { focus: 'Long run to two hours', easy: 50, quality: { kind: 'steady', minutes: 50, steady: 30 }, long: 120, strength: 'full' },
        { focus: 'Taper: less running, same rhythm', easy: 40, quality: { kind: 'tempo', minutes: 40, repeats: 2, tempo: 8, jog: 2 }, long: 80, strength: 'short' },
      ] satisfies HalfWeek[]
    ).map(halfWeek),
    {
      focus: 'Race week: your first half marathon',
      sessions: [
        secondRun(2, { minutes: 30, kind: 'strides' }),
        run(4, 'Short easy run', 'easy', minutes(20), 'Easy and short. No strength work this week. Sleep well on days 5 and 6.'),
        run(
          7,
          'Half marathon',
          'long',
          km(21.1),
          'Run the first 5 km slower than feels natural, then settle in. Drink at every water station and take your carbohydrate as you practised.',
        ),
      ],
    },
  ],
  strength: STRENGTH_BASICS(
    'Do three rounds on day 5. From week 5, if three rounds feel easy, wear a backpack with a few books in it for the squats, step-ups, and split squats. Keep strength away from the day before the long run, do two easy rounds in week 11, and none in race week.',
  ),
  recovery: [
    ...RECOVERY_BASICS,
    h('After the long run'),
    p('Long runs of 90 minutes or more take a day or two to recover from. Walk for 5 minutes afterwards, eat within the hour, and keep the next day free of running. If your legs are still heavy on day 2, make that run shorter and easier.'),
  ],
  references: PLAN_REFERENCES,
  seoDescription: 'A free twelve-week plan for your first half marathon: three runs and one strength session a week, easy by default, with cut-back weeks and a taper.',
  pdf: {
    slug: 'first-half-marathon-plan-pdf',
    title: 'First half marathon plan, printable',
    description: 'The twelve-week First half marathon plan on A4: every session week by week, with the effort guide, heat and fuelling advice, and strength routine.',
  },
}

export const PLANS: readonly FixturePlan[] = [couchTo5k, first10k, firstHalf]

const targetLabel = (target: FixtureTarget) =>
  target.kind === 'duration' ? `${target.minutes} min` : target.kind === 'distance' ? `${target.km} km` : '-'

/**
 * The printable copy of a plan: the disclaimer, its text sections, every session in a week-by-week table, and its
 * references. `site` is the host every page's header names, from the configured site URL.
 */
export const planPdfOf = (plan: FixturePlan, site: string) =>
  planPdf({
    title: plan.title,
    subtitle: `A ${plan.weeks.length}-week plan from the ERC Coaching Team. Free to print and share.`,
    site,
    before: [
      { kind: 'heading', text: 'Who it is for' },
      { kind: 'paragraph', text: plan.audience },
      { kind: 'heading', text: 'Before you start' },
      { kind: 'paragraph', text: plan.prerequisites },
      { kind: 'heading', text: 'How the plan works' },
      ...plan.overview,
    ],
    weeks: plan.weeks.map((week) => ({
      focus: week.focus,
      sessions: week.sessions.map((session) => ({
        day: `Day ${session.day}`,
        title: session.title,
        intensity: SESSION_INTENSITY_LABELS[session.intensity],
        target: targetLabel(session.target),
        notes: session.notes,
      })),
    })),
    after: [{ kind: 'heading', text: 'Strength' }, ...plan.strength, { kind: 'heading', text: 'Recovery' }, ...plan.recovery],
    references: plan.references,
  })
