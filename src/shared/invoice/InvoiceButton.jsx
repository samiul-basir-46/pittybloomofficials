import { useRef, useState } from 'react'
import { Download, FileText, LoaderCircle, X } from 'lucide-react'
import { buildInvoiceDocument } from './invoiceHtml'
import { downloadInvoice } from './downloadInvoice'

// "View invoice" + "Download" for any order, anywhere a customer or admin can see one. The preview is the same
// HTML the download renders, shown in an iframe so nothing here has to be re-styled twice.
// Grows to fit the invoice instead of a fixed height, so a long item list is never cut off.
function InvoiceFrame({ order }) {
  const frameRef = useRef(null)
  const [height, setHeight] = useState(1100)
  const resize = () => {
    const doc = frameRef.current?.contentDocument
    if (doc?.body) setHeight(doc.body.scrollHeight + 4)
  }
  return <iframe ref={frameRef} title={`Invoice ${order.id}`} srcDoc={buildInvoiceDocument(order)} onLoad={resize} className="mx-auto block w-[800px] max-w-full rounded-xl bg-white shadow" style={{ border: 0, height }} />
}

export default function InvoiceButton({ order, className = '' }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')

  const download = async (format) => {
    setBusy(format)
    setError('')
    try { await downloadInvoice(order, format) }
    catch { setError('Could not create the file. Please try again.') }
    finally { setBusy('') }
  }

  return (
    <>
      <div className={`flex flex-wrap items-center gap-2 ${className}`}>
        <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sand bg-white px-4 text-sm font-medium hover:bg-cream">
          <FileText size={16} /> View invoice
        </button>
        <button type="button" disabled={!!busy} onClick={() => download('pdf')} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sand bg-white px-4 text-sm font-medium hover:bg-cream disabled:opacity-60">
          {busy === 'pdf' ? <LoaderCircle size={16} className="animate-spin" /> : <Download size={16} />} Download PDF
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}

      {open && (
        <div role="dialog" aria-modal="true" aria-label="Invoice" className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-3 sm:p-6" onClick={() => setOpen(false)}>
          <div className="flex max-h-full w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-sand px-4 py-3">
              <p className="font-semibold">Invoice {order.id}</p>
              <div className="flex items-center gap-2">
                <button type="button" disabled={!!busy} onClick={() => download('pdf')} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-sand px-3 text-sm font-medium hover:bg-cream disabled:opacity-60">
                  {busy === 'pdf' ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />} Download
                </button>
                <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-lg hover:bg-cream"><X size={18} /></button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto bg-[#F7F5F0] p-3 sm:p-6">
              <InvoiceFrame order={order} />
            </div>
          </div>
        </div>
      )}
    </>
  )
}
