const PAGE_W = 841.89
const PAGE_H = 595.28
const MARGIN = 32
const LINE = 13
const HEADER_H = 18

const COLS = [
  { key: 'folio', label: 'ID', width: 28, align: 'right' },
  { key: 'area', label: 'Área', width: 62 },
  { key: 'articulo', label: 'Artículo', width: 210 },
  { key: 'marca', label: 'Marca / fabricante', width: 150 },
  { key: 'empaque', label: 'Empaque / N/P', width: 90 },
  { key: 'stock', label: 'Stock', width: 42, align: 'right' },
  { key: 'min', label: 'Min', width: 38, align: 'right' },
  { key: 'pedir', label: 'A pedir', width: 48, align: 'right' },
  { key: 'estado', label: 'Estado', width: 70 },
]

const toWinAnsi = (value) => {
  const map = {
    Á: '\xC1',
    É: '\xC9',
    Í: '\xCD',
    Ó: '\xD3',
    Ú: '\xDA',
    Ñ: '\xD1',
    Ü: '\xDC',
    á: '\xE1',
    é: '\xE9',
    í: '\xED',
    ó: '\xF3',
    ú: '\xFA',
    ñ: '\xF1',
    ü: '\xFC',
    '¿': '\xBF',
    '¡': '\xA1',
    '°': '\xB0',
    '·': '\xB7',
    '—': '-',
    '–': '-',
    '…': '...',
  }
  return String(value ?? '')
    .replace(/[^\x00-\x7F]/g, (ch) => map[ch] ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

const textWidth = (text, size) => String(text ?? '').length * size * 0.5

const wrapText = (text, maxWidth, size) => {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ['']
  const lines = []
  let current = ''
  words.forEach((word) => {
    const next = current ? `${current} ${word}` : word
    if (textWidth(next, size) <= maxWidth) {
      current = next
      return
    }
    if (current) lines.push(current)
    if (textWidth(word, size) <= maxWidth) {
      current = word
      return
    }
    let chunk = ''
    Array.from(word).forEach((ch) => {
      if (textWidth(chunk + ch, size) > maxWidth && chunk) {
        lines.push(chunk)
        chunk = ch
      } else {
        chunk += ch
      }
    })
    current = chunk
  })
  if (current) lines.push(current)
  return lines
}

const rgb = (hex) => {
  const raw = hex.replace('#', '')
  return [
    Number.parseInt(raw.slice(0, 2), 16) / 255,
    Number.parseInt(raw.slice(2, 4), 16) / 255,
    Number.parseInt(raw.slice(4, 6), 16) / 255,
  ]
    .map((n) => n.toFixed(3))
    .join(' ')
}

const buildReportRows = (rows, parseStock) =>
  [...rows]
    .sort((a, b) => Number(a.folio ?? 0) - Number(b.folio ?? 0))
    .map((row) => {
      const marca = String(row.fabricante ?? '').trim()
      return {
        folio: String(row.folio ?? ''),
        area: row.area || 'Almacén',
        articulo: row.componente || '',
        marca: marca || (row.origen === 'ems' ? 'N/A' : ''),
        empaque: row.np || '',
        stock: String(parseStock(row.stock)),
        min: String(parseStock(row.minStock)),
        pedir: String(parseStock(row.aPedir)),
        estado: row.bajo ? 'Stock bajo' : 'En rango',
        bajo: Boolean(row.bajo),
        origen: row.origen,
      }
    })

export const downloadOrdenesPdf = ({
  rows,
  page = 1,
  totalPages = 1,
  parseStock,
  exportedAt,
  fileStamp,
  brandHex = '671223',
  trimHex = 'C0B07D',
  enableEms = true,
}) => {
  const tablePage = page
  const dataRows = buildReportRows(rows, parseStock)
  const lowCount = dataRows.filter((row) => row.bajo).length
  const pedirTotal = dataRows.reduce((sum, row) => sum + Number(row.pedir || 0), 0)
  const almacenCount = dataRows.filter((row) => row.origen !== 'ems').length
  const emsCount = dataRows.filter((row) => row.origen === 'ems').length

  const objects = []
  const pages = []
  let pageIndex = 0

  const startPage = () => {
    pageIndex += 1
    const cmds = []
    const [r, g, b] = rgb(brandHex || '671223').split(' ')
    cmds.push(`${r} ${g} ${b} rg`)
    cmds.push(`${MARGIN} ${PAGE_H - 46} ${PAGE_W - MARGIN * 2} 22 re f`)
    cmds.push('1 1 1 rg')
    cmds.push(`BT /F-Bold 13 Tf 36 553 Td (${toWinAnsi('Reporte de órdenes')}) Tj ET`)
    return { cmds, y: 536 }
  }

  const drawTableHeader = (page) => {
    page.cmds.push(`${rgb(trimHex)} rg`)
    page.cmds.push(`${MARGIN} ${page.y - HEADER_H + 4} ${PAGE_W - MARGIN * 2} ${HEADER_H} re f`)
    page.cmds.push('0 0 0 rg')
    let x = MARGIN + 4
    COLS.forEach((col) => {
      const labelX = col.align === 'right' ? x + col.width - 6 - textWidth(col.label, 8) : x
      page.cmds.push(`BT /F-Bold 8 Tf ${labelX.toFixed(2)} ${(page.y - 8).toFixed(2)} Td (${toWinAnsi(col.label)}) Tj ET`)
      x += col.width
    })
    page.y -= HEADER_H + 2
  }

  const ensureSpace = (page, height) => {
    if (page.y - height > 52) return page
    pages.push(page)
    const next = startPage()
    drawTableHeader(next)
    return next
  }

  let sheet = startPage()
  drawTableHeader(sheet)

  dataRows.forEach((row) => {
    const wrapped = COLS.map((col) => wrapText(row[col.key], col.width - 8, 8))
    const lineCount = Math.max(1, ...wrapped.map((lines) => lines.length))
    const rowH = Math.max(LINE, lineCount * 10 + 6)
    sheet = ensureSpace(sheet, rowH)

    if (row.bajo) {
      sheet.cmds.push('0.980 0.910 0.910 rg')
      sheet.cmds.push(`${MARGIN} ${sheet.y - rowH + 4} ${PAGE_W - MARGIN * 2} ${rowH} re f`)
    }

    let x = MARGIN + 4
    COLS.forEach((col, colIndex) => {
      const lines = wrapped[colIndex]
      const color = row.bajo && (col.key === 'estado' || col.key === 'stock') ? rgb('E02B2B') : '0 0 0'
      sheet.cmds.push(`${color} rg`)
      lines.forEach((line, index) => {
        const lineX =
          col.align === 'right' ? x + col.width - 6 - textWidth(line, 8) : x
        const lineY = sheet.y - 8 - index * 10
        sheet.cmds.push(`BT /F 8 Tf ${lineX.toFixed(2)} ${lineY.toFixed(2)} Td (${toWinAnsi(line)}) Tj ET`)
      })
      x += col.width
    })
    sheet.y -= rowH
  })

  sheet = ensureSpace(sheet, 78)
  sheet.y -= 10
  sheet.cmds.push(`${rgb(brandHex)} rg`)
  sheet.cmds.push(`${MARGIN} ${sheet.y - 4} 80 1 re f`)
  sheet.cmds.push('0 0 0 rg')
  sheet.cmds.push(`BT /F-Bold 11 Tf ${MARGIN} ${sheet.y - 18} Td (Resumen) Tj ET`)
  const summary = [
    `Filas en esta página: ${dataRows.length}`,
    `Con stock bajo: ${lowCount}`,
    `Piezas a pedir: ${pedirTotal}`,
    `De Almacén: ${almacenCount}`,
    ...(enableEms ? [`De EMS: ${emsCount}`] : []),
  ]
  summary.forEach((line, index) => {
    sheet.cmds.push(`BT /F 9 Tf ${MARGIN} ${sheet.y - 34 - index * 12} Td (${toWinAnsi(line)}) Tj ET`)
  })
  pages.push(sheet)

  const addObject = (body) => {
    objects.push(body)
    return objects.length
  }

  const fontRegular = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  const fontBold = addObject(
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
  )

  const contentIds = pages.map((item) => {
    const stream = item.cmds.join('\n')
    return addObject(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
  })

  const pageIds = contentIds.map((contentId) =>
    addObject(
      `<< /Type /Page /Parent 0 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F ${fontRegular} 0 R /F-Bold ${fontBold} 0 R >> >> /Contents ${contentId} 0 R >>`
    )
  )

  const pagesId = addObject(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`)
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`
  pageIds.forEach((id) => {
    objects[id - 1] = objects[id - 1].replace('/Parent 0 0 R', `/Parent ${pagesId} 0 R`)
  })

  const catalogId = addObject(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`)

  let pdf = '%PDF-1.4\n'
  const offsets = [0]
  objects.forEach((body, index) => {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`
  })
  const xref = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n`
  pdf += '0000000000 65535 f \n'
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`

  const bytes = new Uint8Array(pdf.length)
  for (let i = 0; i < pdf.length; i += 1) bytes[i] = pdf.charCodeAt(i) & 0xff
  const blob = new Blob([bytes], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `ordenes-almacen2_${fileStamp}_pag${tablePage}.pdf`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}
