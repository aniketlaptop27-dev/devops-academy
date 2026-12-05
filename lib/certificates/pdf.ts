import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'

/** Builds a one-page landscape certificate. Clearly labelled as a DevOps Academy certificate, not an accredited qualification. */
export async function certificatePdf(opts: { name: string; title: string; serial: string; issuedAt: Date; verifyUrl: string }) {
  const doc = await PDFDocument.create()
  doc.setTitle(`DevOps Academy Certificate ${opts.serial}`)
  doc.setAuthor('DevOps Academy')
  const page = doc.addPage([842, 595])
  const { width, height } = page.getSize()
  const serif = await doc.embedFont(StandardFonts.TimesRoman)
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold)
  const sans = await doc.embedFont(StandardFonts.Helvetica)
  const sansBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const ink = rgb(0.08, 0.1, 0.13)
  const dim = rgb(0.38, 0.43, 0.49)
  const accent = rgb(0.18, 0.44, 0.88)
  const clean = (s: string) => s.replace(/[^\x20-\x7E]/g, (c) => ({ '—': '-', '–': '-', '’': "'", '‘': "'", '“': '"', '”': '"' })[c] ?? '?')
  const center = (text: string, y: number, font: typeof serif, size: number, color = ink) => {
    const t = clean(text)
    page.drawText(t, { x: (width - font.widthOfTextAtSize(t, size)) / 2, y, size, font, color })
  }
  page.drawRectangle({ x: 24, y: 24, width: width - 48, height: height - 48, borderColor: accent, borderWidth: 2 })
  page.drawRectangle({ x: 32, y: 32, width: width - 64, height: height - 64, borderColor: rgb(0.85, 0.88, 0.92), borderWidth: 0.75 })
  center('DEVOPS ACADEMY', height - 100, sansBold, 14, accent)
  center('Certificate of Completion', height - 160, serifBold, 38)
  center('This certifies that', height - 215, serif, 15, dim)
  let nameSize = 34
  while (serifBold.widthOfTextAtSize(clean(opts.name), nameSize) > width - 160 && nameSize > 16) nameSize--
  center(opts.name, height - 265, serifBold, nameSize)
  page.drawLine({ start: { x: width / 2 - 180, y: height - 278 }, end: { x: width / 2 + 180, y: height - 278 }, thickness: 0.75, color: rgb(0.8, 0.83, 0.87) })
  center('has successfully completed', height - 310, serif, 15, dim)
  center(opts.title, height - 345, serifBold, 22)
  const date = opts.issuedAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  page.drawText(clean(`Issued ${date}`), { x: 80, y: 110, size: 11, font: sans, color: ink })
  page.drawText(clean(`Certificate ID ${opts.serial}`), { x: 80, y: 94, size: 11, font: sans, color: ink })
  const v = clean(`Verify: ${opts.verifyUrl}`)
  page.drawText(v, { x: width - 80 - sans.widthOfTextAtSize(v, 9), y: 94, size: 9, font: sans, color: dim })
  center('This is a DevOps Academy completion certificate. It is not an accredited or vendor qualification.', 52, sans, 8.5, dim)
  return doc.save()
}
