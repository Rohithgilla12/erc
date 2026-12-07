/**
 * A printable A4 training plan: text sections, then a week-by-week table that breaks across pages, written by hand so
 * the seed needs no PDF library. Text is set in the standard Helvetica fonts, which every reader has, and must be
 * ASCII: the widths below are Adobe's metrics for characters 32 to 126, used to wrap lines.
 */

const WIDTHS = {
  regular: [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278,
    278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722,
    667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556,
    556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
  ],
  bold: [
    278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333,
    333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722,
    667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611,
    611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
  ],
} as const

type Font = keyof typeof WIDTHS

export type PdfBlock = { kind: 'heading'; text: string } | { kind: 'paragraph'; text: string } | { kind: 'list'; items: readonly string[] }

export type PdfSession = { day: string; title: string; intensity: string; target: string; notes: string }
export type PdfWeek = { focus: string; sessions: readonly PdfSession[] }

export type PlanPdf = {
  title: string
  subtitle: string
  before: readonly PdfBlock[]
  weeks: readonly PdfWeek[]
  after: readonly PdfBlock[]
}

const PAGE = { width: 595, height: 842, margin: 48 }
const CONTENT_WIDTH = PAGE.width - 2 * PAGE.margin
const FOOTER_Y = 28

const assertAscii = (text: string) => {
  const bad = /[^\x20-\x7e]/.exec(text)
  if (bad) throw new Error(`The plan PDF takes ASCII text only; found ${JSON.stringify(bad[0])} in "${text}"`)
  return text
}

const textWidth = (text: string, font: Font, size: number) =>
  [...text].reduce((sum, char) => sum + (WIDTHS[font][char.charCodeAt(0) - 32] ?? 600), 0) * (size / 1000)

const wrap = (text: string, font: Font, size: number, width: number): string[] => {
  const lines: string[] = []
  let line = ''
  for (const word of assertAscii(text).split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word
    if (line && textWidth(next, font, size) > width) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines.length > 0 ? lines : ['']
}

const escape = (text: string) => text.replace(/[\\()]/g, (char) => `\\${char}`)
const num = (value: number) => Number(value.toFixed(2)).toString()

class Pages {
  readonly streams: string[][] = []
  private y = 0

  constructor() {
    this.newPage()
  }

  private get ops() {
    return this.streams[this.streams.length - 1]!
  }

  newPage() {
    this.streams.push([])
    this.y = PAGE.height - PAGE.margin
  }

  /** Starts a new page unless `height` points still fit above the footer; returns whether it did. */
  ensure(height: number) {
    if (this.y - height >= PAGE.margin) return false
    this.newPage()
    return true
  }

  text(x: number, y: number, text: string, font: Font, size: number) {
    this.ops.push(`BT /${font === 'bold' ? 'F2' : 'F1'} ${size} Tf ${num(x)} ${num(y)} Td (${escape(text)}) Tj ET`)
  }

  rule(x1: number, y: number, x2: number, grey = 0.75) {
    this.ops.push(`${grey} G 0.5 w ${num(x1)} ${num(y)} m ${num(x2)} ${num(y)} l S`)
  }

  fill(x: number, y: number, width: number, height: number, grey: number) {
    this.ops.push(`${grey} g ${num(x)} ${num(y)} ${num(width)} ${num(height)} re f 0 g`)
  }

  /** Wrapped text from the cursor down, `gap` points of space after it. */
  flow(text: string, font: Font, size: number, { indent = 0, gap = 4, bullet = false } = {}) {
    const leading = size * 1.35
    const lines = wrap(text, font, size, CONTENT_WIDTH - indent)
    lines.forEach((line, index) => {
      this.ensure(leading)
      this.y -= leading
      if (bullet && index === 0) this.text(PAGE.margin + indent - 10, this.y, '-', font, size)
      this.text(PAGE.margin + indent, this.y, line, font, size)
    })
    this.y -= gap
  }

  space(points: number) {
    this.y -= points
  }

  get cursor() {
    return this.y
  }

  set cursor(value: number) {
    this.y = value
  }
}

const blocks = (pages: Pages, items: readonly PdfBlock[]) => {
  for (const item of items) {
    if (item.kind === 'heading') {
      pages.ensure(40)
      pages.space(6)
      pages.flow(item.text, 'bold', 12, { gap: 2 })
    } else if (item.kind === 'paragraph') pages.flow(item.text, 'regular', 10)
    else {
      for (const entry of item.items) pages.flow(entry, 'regular', 10, { indent: 14, gap: 1, bullet: true })
      pages.space(3)
    }
  }
}

const COLUMNS = [
  { title: 'Day', width: 34 },
  { title: 'Session', width: 120 },
  { title: 'Effort', width: 52 },
  { title: 'Target', width: 50 },
  { title: 'Notes', width: CONTENT_WIDTH - 34 - 120 - 52 - 50 },
] as const
const CELL_PAD = 4
const TABLE_SIZE = 8.5
const TABLE_LEADING = TABLE_SIZE * 1.3

const tableHeader = (pages: Pages) => {
  const height = TABLE_LEADING + 2 * CELL_PAD
  pages.fill(PAGE.margin, pages.cursor - height, CONTENT_WIDTH, height, 0.88)
  let x = PAGE.margin
  for (const column of COLUMNS) {
    pages.text(x + CELL_PAD, pages.cursor - CELL_PAD - TABLE_SIZE, column.title, 'bold', TABLE_SIZE)
    x += column.width
  }
  pages.cursor -= height
}

const table = (pages: Pages, weeks: readonly PdfWeek[]) => {
  pages.ensure(80)
  tableHeader(pages)
  weeks.forEach((week, index) => {
    const band = TABLE_LEADING + 2 * CELL_PAD
    const firstRow = wrapRow(week.sessions[0]!)
    // Keep a week's title with at least its first session.
    if (pages.ensure(band + rowHeight(firstRow))) tableHeader(pages)
    pages.fill(PAGE.margin, pages.cursor - band, CONTENT_WIDTH, band, 0.95)
    pages.text(PAGE.margin + CELL_PAD, pages.cursor - CELL_PAD - TABLE_SIZE, `Week ${index + 1}: ${week.focus}`, 'bold', TABLE_SIZE)
    pages.cursor -= band
    for (const session of week.sessions) {
      const cells = wrapRow(session)
      const height = rowHeight(cells)
      if (pages.ensure(height)) tableHeader(pages)
      let x = PAGE.margin
      cells.forEach((lines, column) => {
        lines.forEach((line, at) => pages.text(x + CELL_PAD, pages.cursor - CELL_PAD - TABLE_SIZE - at * TABLE_LEADING, line, 'regular', TABLE_SIZE))
        x += COLUMNS[column]!.width
      })
      pages.cursor -= height
      pages.rule(PAGE.margin, pages.cursor, PAGE.margin + CONTENT_WIDTH, 0.8)
    }
  })
  pages.space(10)
}

const wrapRow = (session: PdfSession) =>
  [session.day, session.title, session.intensity, session.target, session.notes].map((text, column) =>
    wrap(text, 'regular', TABLE_SIZE, COLUMNS[column]!.width - 2 * CELL_PAD),
  )

const rowHeight = (cells: string[][]) => Math.max(...cells.map((lines) => lines.length)) * TABLE_LEADING + 2 * CELL_PAD

export function planPdf(plan: PlanPdf): Buffer {
  const pages = new Pages()
  pages.flow(plan.title, 'bold', 20, { gap: 2 })
  pages.flow(plan.subtitle, 'regular', 10, { gap: 8 })
  pages.rule(PAGE.margin, pages.cursor, PAGE.margin + CONTENT_WIDTH, 0.6)
  pages.space(4)
  blocks(pages, plan.before)
  pages.ensure(40)
  pages.space(6)
  pages.flow('Week by week', 'bold', 12, { gap: 6 })
  table(pages, plan.weeks)
  blocks(pages, plan.after)

  const total = pages.streams.length
  const footer = assertAscii(`${plan.title} | Endurance Run Club | erc.gilla.fun`)
  pages.streams.forEach((ops, index) => {
    ops.push(`BT /F1 8 Tf ${PAGE.margin} ${FOOTER_Y} Td (${escape(footer)}) Tj ET`)
    const label = `Page ${index + 1} of ${total}`
    ops.push(`BT /F1 8 Tf ${num(PAGE.width - PAGE.margin - textWidth(label, 'regular', 8))} ${FOOTER_Y} Td (${label}) Tj ET`)
  })
  return serialise(plan.title, pages.streams)
}

/** Objects 1 to 5 are fixed; each page then takes a page object and a content stream. */
function serialise(title: string, streams: readonly string[][]): Buffer {
  const pageIds = streams.map((_, index) => 6 + index * 2)
  const font = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${streams.length} >>`,
    font('Helvetica'),
    font('Helvetica-Bold'),
    `<< /Title (${escape(assertAscii(title))}) /Author (Endurance Run Club) /Producer (ERC) >>`,
    ...streams.flatMap((ops, index) => {
      const content = ops.join('\n')
      return [
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageIds[index]! + 1} 0 R >>`,
        `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
      ]
    }),
  ]
  let body = '%PDF-1.4\n'
  const offsets = objects.map((object, index) => {
    const offset = body.length
    body += `${index + 1} 0 obj\n${object}\nendobj\n`
    return offset
  })
  const xref = body.length
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  body += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(body, 'latin1')
}
