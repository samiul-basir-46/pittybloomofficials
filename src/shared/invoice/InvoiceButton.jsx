import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, FileText, LoaderCircle, X } from 'lucide-react'
import { buildInvoiceDocument } from './invoiceHtml'
import { downloadInvoice } from './downloadInvoice'

const INVOICE_WIDTH = 800

// "View invoice" + "Download" for any order, anywhere a customer or admin can see one. The preview is the same
// HTML the download renders, shown in an iframe so nothing here has to be re-styled twice.
// Auto-scales the 800px sheet to fit mobile, tablet, and desktop widths with zero horizontal overflow
// and a single vertical scrollbar on the modal body.
function InvoiceFrame({ order }) {
  const wrapRef = useRef(null)
  const frameRef = useRef(null)
  const [containerWidth, setContainerWidth] = useState(INVOICE_WIDTH)
  const [sheetHeight, setSheetHeight] = useState(960)

  useEffect(() => {
    const element = wrapRef.current
    if (!element) return undefined
    const measure = () => {
      const next = Math.floor(element.clientWidth)
      if (next > 0) setContainerWidth(next)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const measureHeight = () => {
    const doc = frameRef.current?.contentDocument
    if (!doc) return
    const sheet = doc.querySelector('.sheet')
    const measured = Math.ceil(sheet?.scrollHeight || doc.body?.scrollHeight || 960)
    if (measured > 0) setSheetHeight(measured)
  }

  const handleLoad = () => {
    measureHeight()
    const doc = frameRef.current?.contentDocument
    doc?.fonts?.ready?.then(measureHeight).catch(() => {})
  }

  const invoiceDoc = useMemo(() => buildInvoiceDocument(order), [order])
  const scale = Math.min(1, containerWidth / INVOICE_WIDTH)
  const scaledWidth = Math.floor(INVOICE_WIDTH * scale)
  const scaledHeight = Math.ceil(sheetHeight * scale)

  return (
    <div ref={wrapRef} className="w-full overflow-x-hidden">
      <div className="mx-auto overflow-hidden rounded-xl bg-white shadow" style={{ width: scaledWidth, height: scaledHeight }}>
        <iframe
          ref={frameRef}
          title={`Invoice ${order.id}`}
          srcDoc={invoiceDoc}
          scrolling="no"
          onLoad={handleLoad}
          className="pointer-events-none block bg-white"
          style={{
            border: 0,
            width: INVOICE_WIDTH,
            height: sheetHeight,
            transform: scale < 1 ? `scale(${scale})` : undefined,
            transformOrigin: 'top left',
          }}
        />
      </div>
    </div>
  )
}

export default function InvoiceButton({ order, className = '' }) {
  const [open, setOpen] = useState(false)
  const [formatsOpen, setFormatsOpen] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const busyRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  if (!order) return null

  const closeModal = () => {
    setOpen(false)
    setFormatsOpen(false)
    setError('')
  }

  const download = async (format) => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(format)
    setError('')
    try {
      await downloadInvoice(order, format)
      if (mountedRef.current) setFormatsOpen(false)
    } catch {
      if (mountedRef.current) setError('Could not create the file. Please try again.')
    } finally {
      busyRef.current = false
      if (mountedRef.current) setBusy('')
    }
  }

  return (
    <>
      <div className={`flex flex-wrap items-center gap-2 ${className}`}>
        <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sand bg-white px-4 text-sm font-medium hover:bg-cream">
          <FileText size={16} /> View invoice
        </button>
      </div>

      {open && (
        <div role="dialog" aria-modal="true" aria-label="Invoice" className="fixed inset-0 z-50 grid cursor-pointer place-items-center bg-black/50 p-2 sm:p-5" onClick={closeModal}>
          <div className="flex max-h-[92dvh] w-full max-w-[880px] cursor-default flex-col overflow-hidden rounded-2xl bg-white shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-2 border-b border-sand px-4 py-3">
              <p className="min-w-0 truncate font-semibold">Invoice {order.id}</p>
              <div className="flex shrink-0 items-center gap-2">
                <div className="relative">
                  <button type="button" disabled={!!busy} aria-expanded={formatsOpen} onClick={() => setFormatsOpen((value) => !value)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60">
                    {busy ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />} {busy ? `Preparing ${busy.toUpperCase()}...` : 'Download'}
                  </button>
                  {formatsOpen && <div className="absolute right-0 top-full z-10 mt-2 w-40 overflow-hidden rounded-xl border border-sand bg-white p-1 shadow-lg">
                    {['pdf', 'jpg'].map((format) => <button key={format} type="button" disabled={!!busy} onClick={() => download(format)} className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-medium hover:bg-cream disabled:opacity-60"><Download size={14} /> Download {format.toUpperCase()}</button>)}
                  </div>}
                </div>
                <button type="button" aria-label="Close" onClick={closeModal} className="grid size-9 place-items-center rounded-lg hover:bg-cream"><X size={18} /></button>
              </div>
            </div>
            {error && <p role="alert" className="border-b border-sand px-4 py-2 text-xs text-red-600">{error}</p>}
            <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain bg-[#F7F5F0] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-6">
              <InvoiceFrame order={order} />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
