// Renders the invoice HTML offscreen and saves it as a PDF or JPG. Shared by every "Download invoice" button.
import { buildInvoiceHtml } from './invoiceHtml'
import { isIOS } from '../services/firebaseClient'

const safeFilenamePart = (value) => String(value || '').normalize('NFKC').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').trim().replace(/\s+/g, '-').slice(0, 60)

async function saveBlob(blob, filename, mimeType) {
  // On iOS Safari & Instagram/Facebook WKWebView, native Share Sheet saves directly to Files / Photos
  // without popup/download blocking. Fall back to an appended <a download> with a 60s blob lifetime.
  if (isIOS && typeof File === 'function' && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], filename, { type: mimeType })
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename })
        return
      }
    } catch (error) {
      if (error?.name === 'AbortError') return
    }
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  link.style.display = 'none'
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Keep blob URL alive long enough for iOS Safari's native "Do you want to download?" sheet.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export async function downloadInvoice(order, format = 'pdf') {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;background:#fff;z-index:-1'
  const { style, body } = buildInvoiceHtml(order)
  host.innerHTML = `<style>${style}</style>${body}`
  document.body.append(host)
  let canvas = null
  try {
    const sheet = host.querySelector('.sheet')
    // Stay well below iOS Safari's 16.7MP canvas cap even on long invoices.
    const sheetHeight = Math.max(1, sheet?.scrollHeight || 1100)
    const maxScaleForIOS = Math.min(isIOS ? 1.6 : 2, Math.sqrt(8_000_000 / (800 * sheetHeight)))
    const scale = Math.max(1, Number.isFinite(maxScaleForIOS) ? maxScaleForIOS : 2)
    canvas = await html2canvas(sheet, { scale, backgroundColor: '#ffffff', useCORS: true })
    const filename = `invoice-${safeFilenamePart(order.id) || 'order'}`
    if (format === 'jpg') {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.94))
      if (!blob) throw new Error('Could not create the JPG file.')
      await saveBlob(blob, `${filename}.jpg`, 'image/jpeg')
      return
    }
    // Slice the tall canvas across as many A4 pages as it needs, so a long item list prints cleanly.
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
    const pageWidth = 210, pageHeight = 297
    const sliceHeight = Math.floor(canvas.width * pageHeight / pageWidth)
    for (let top = 0, page = 0; top < canvas.height; top += sliceHeight, page += 1) {
      const section = document.createElement('canvas')
      section.width = canvas.width
      section.height = Math.min(sliceHeight, canvas.height - top)
      try {
        section.getContext('2d').drawImage(canvas, 0, top, canvas.width, section.height, 0, 0, section.width, section.height)
        if (page > 0) pdf.addPage()
        pdf.addImage(section.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, pageWidth, section.height * pageWidth / canvas.width)
      } finally {
        section.width = 0
        section.height = 0
      }
    }
    if (isIOS) {
      await saveBlob(pdf.output('blob'), `${filename}.pdf`, 'application/pdf')
    } else {
      pdf.save(`${filename}.pdf`)
    }
  } finally {
    if (canvas) {
      canvas.width = 0
      canvas.height = 0
    }
    host.remove()
  }
}
