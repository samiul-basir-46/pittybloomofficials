// Renders the invoice HTML offscreen and saves it as a PDF or JPG. Shared by every "Download invoice" button.
import { buildInvoiceHtml } from './invoiceHtml'

const safeFilenamePart = (value) => String(value || '').normalize('NFKC').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').trim().replace(/\s+/g, '-').slice(0, 60)

export async function downloadInvoice(order, format = 'pdf') {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')])
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;background:#fff;z-index:-1'
  const { style, body } = buildInvoiceHtml(order)
  host.innerHTML = `<style>${style}</style>${body}`
  document.body.append(host)
  try {
    const canvas = await html2canvas(host.querySelector('.sheet'), { scale: 2, backgroundColor: '#ffffff', useCORS: true })
    const filename = `invoice-${safeFilenamePart(order.id) || 'order'}`
    if (format === 'jpg') {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.94))
      if (!blob) throw new Error('Could not create the JPG file.')
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a'); link.href = url; link.download = `${filename}.jpg`; link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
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
      section.getContext('2d').drawImage(canvas, 0, top, canvas.width, section.height, 0, 0, section.width, section.height)
      if (page > 0) pdf.addPage()
      pdf.addImage(section.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, pageWidth, section.height * pageWidth / canvas.width)
    }
    pdf.save(`${filename}.pdf`)
  } finally {
    host.remove()
  }
}
