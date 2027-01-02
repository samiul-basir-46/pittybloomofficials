// One invoice design, used everywhere an invoice is shown or downloaded: the customer success screens, the
// account order page, and the admin order page. Keep this file the only place that draws an invoice.
import { SITE } from '../config/site'
import { hasMagazineItem } from '../utils/orderCategory'
import { formatPrice } from '../utils/format'
import { itemDisplayQty } from '../utils/orders'
import { calculateAdvanceAmount } from '../utils/advancePayment'

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const formatDate = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

// Builds the invoice as a standalone HTML string (its own <style>), so it can be dropped into an offscreen
// node for PDF/JPG export, or straight into an iframe's srcdoc for an on-page preview.
export function buildInvoiceHtml(rawOrder) {
  const order = rawOrder ?? {}
  const customer = order.customer ?? {}
  const items = Array.isArray(order.items) ? order.items : []
  const subtotal = items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 1), 0)
  const deliveryCharge = Number(order.deliveryCharge ?? order.deliveryInfo?.standardCharge) || 0
  const rushCharge = Number(order.rushCharge) || 0
  const advancePaid = Number(order.advancePaid) || 0
  const total = Number(order.total) || subtotal + deliveryCharge + rushCharge
  const due = Math.max(0, total - advancePaid)
  // Only Magazine orders carry the 30% advance-after-draft term; other products are paid on delivery.
  const advanceApplies = hasMagazineItem(order)
  const advanceDue = advancePaid || !advanceApplies ? 0 : calculateAdvanceAmount(total)

  const itemRows = items.map((item) => {
    const rawUnitPrice = Number(item.price) || 0
    const rawQty = Number(item.qty) || 1
    const lineTotal = rawUnitPrice * rawQty
    const displayQty = itemDisplayQty(item)
    const unitPriceLabel = displayQty !== rawQty
      ? (lineTotal % displayQty === 0 ? formatPrice(lineTotal / displayQty) : 'Combo')
      : formatPrice(rawUnitPrice)
    return `<tr><td><strong>${escapeHtml(item.name || 'Product')}</strong>${item.optionLabel ? `<small>${escapeHtml(item.optionLabel)}</small>` : ''}</td><td class="num">${displayQty}</td><td class="num">${escapeHtml(unitPriceLabel)}</td><td class="num">${escapeHtml(formatPrice(lineTotal))}</td></tr>`
  }).join('')

  const deliveryInfo = order.deliveryInfo ?? {}
  const address = deliveryInfo.address || customer.address || ''
  const city = deliveryInfo.city || customer.city || ''

  const style = `*{box-sizing:border-box}html,body{margin:0;padding:0;background:#fff}.sheet{position:relative;isolation:isolate;overflow:hidden;width:800px;background:#fff;color:#2A2824;padding:44px 48px;font:14px/1.6 -apple-system,Segoe UI,Arial,sans-serif;overflow-wrap:break-word}
.watermark{position:absolute;inset:0;z-index:0;display:grid;place-items:center;overflow:hidden;pointer-events:none;user-select:none;color:#532F30;opacity:.055;font:700 68px/1 Georgia,serif;letter-spacing:.04em}
.watermark span{transform:rotate(-28deg);white-space:nowrap}
.sheet>:not(.watermark){position:relative;z-index:1}
.top{display:flex;justify-content:space-between;gap:24px}
.brand{font:700 22px/1.3 Georgia,serif;color:#532F30}
.addr{margin-top:6px;color:#6B665C;font-size:12.5px}
.addr p{margin:2px 0}
.right{text-align:right}
.title{font:700 26px/1.2 Georgia,serif;letter-spacing:.04em;color:#2A2824}
.rule{height:1px;background:#E6E2D8;margin:22px 0}
.meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:28px}
.meta h2{font-size:10.5px;text-transform:uppercase;letter-spacing:.08em;color:#9A9488;margin:0 0 8px;font-weight:700}
.meta p{margin:2px 0}
.meta .kv{display:flex;justify-content:space-between;gap:12px;max-width:260px}
.meta .kv span:first-child{color:#6B665C}
table{width:100%;border-collapse:collapse;margin-top:28px}
thead th{text-align:left;font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:#9A9488;padding:0 10px 10px;border-bottom:2px solid #2A2824}
tbody td{padding:13px 10px;border-bottom:1px solid #ECE8DF;vertical-align:top}
tbody small{display:block;color:#8C877C;margin-top:3px;font-size:12px}
.num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.bottom{display:flex;justify-content:space-between;gap:40px;margin-top:28px;align-items:flex-start}
.notes{flex:1;min-width:0}
.notes h3{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#9A9488;margin:0 0 6px;font-weight:700}
.notes p{margin:0 0 16px;color:#4A463E;font-size:12.5px;line-height:1.6}
.totals{width:300px;flex-shrink:0}
.line{display:flex;justify-content:space-between;gap:16px;padding:7px 0;font-size:13.5px}
.line span:first-child{color:#6B665C}
.grand{border-top:2px solid #2A2824;margin-top:4px;padding-top:12px;font-weight:700;font-size:17px}
.advance{border-radius:10px;background:#F6EFEE;border:1px solid #EAD9D6;padding:12px 14px;margin-top:10px}
.advance .row{display:flex;justify-content:space-between;font-weight:700;color:#532F30}
.advance p{margin:5px 0 0;font-size:11.5px;color:#6B665C;line-height:1.5}
.due{border-radius:10px;background:#F7F5F0;padding:11px 14px;margin-top:8px;display:flex;justify-content:space-between;font-weight:700}
.foot{margin-top:40px;padding-top:16px;border-top:1px solid #ECE8DF;text-align:center;color:#9A9488;font-size:11.5px}`

  const paymentTermsText = advancePaid
    ? `An advance of ${escapeHtml(formatPrice(advancePaid))} has been received. The remaining ${escapeHtml(formatPrice(due))} is due on delivery.`
    : advanceApplies
      ? `Your order is already confirmed — no separate confirmation message will be sent right away. We will share your design draft 2–3 days before your delivery date. Once approved, an advance of <strong>${escapeHtml(formatPrice(advanceDue))} (30% of the total)</strong> is due to begin production, and the remaining balance is paid on delivery.`
      : `Your order is already confirmed — no separate confirmation message will be sent right away. The full amount is payable on delivery.`
  const notesHtml = `<div class="notes">
    <h3>Payment terms</h3>
    <p>${paymentTermsText}</p>
    <h3>Notes</h3>
    <p>Thank you for choosing ${escapeHtml(SITE.name)}. Questions about this invoice? Reach us at ${escapeHtml(SITE.email)} or WhatsApp ${escapeHtml(SITE.whatsapp)}.</p>
  </div>`

  const body = `<main class="sheet">
    <div class="watermark" aria-hidden="true"><span>PittyBloom</span></div>
    <header class="top">
      <div>
        <div class="brand">${escapeHtml(SITE.name)}</div>
        <div class="addr"><p>${escapeHtml(SITE.email)}</p><p>${escapeHtml(SITE.whatsapp)}</p><p>Bangladesh</p></div>
      </div>
      <div class="right">
        <div class="title">INVOICE</div>
        <div class="addr"><p><strong>${escapeHtml(order.id)}</strong></p><p>Issued ${escapeHtml(formatDate(order.createdAt))}</p></div>
      </div>
    </header>
    <div class="rule"></div>
    <section class="meta">
      <div>
        <h2>Bill to</h2>
        <p><strong>${escapeHtml(customer.name || 'Customer')}</strong></p>
        ${customer.phone ? `<p>${escapeHtml(customer.phone)}</p>` : ''}
        ${customer.instagram ? `<p>${escapeHtml(customer.instagram)}</p>` : ''}
        ${address ? `<p>${escapeHtml(address)}</p>` : ''}
        ${city ? `<p>${escapeHtml(city)}</p>` : ''}
      </div>
      <div class="right">
        <div class="kv" style="margin-left:auto"><span>Order date</span><span>${escapeHtml(formatDate(order.createdAt))}</span></div>
        <div class="kv" style="margin-left:auto"><span>Status</span><span>${escapeHtml(order.status || 'New')}</span></div>
        ${order.deliveryInfo?.date ? `<div class="kv" style="margin-left:auto"><span>Delivery date</span><span>${escapeHtml(formatDate(order.deliveryInfo.date))}</span></div>` : ''}
      </div>
    </section>
    <table>
      <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead>
      <tbody>${itemRows || '<tr><td colspan="4">No items listed</td></tr>'}</tbody>
    </table>
    <section class="bottom">
      ${notesHtml}
      <div class="totals">
        <div class="line"><span>Subtotal</span><span>${escapeHtml(formatPrice(subtotal))}</span></div>
        <div class="line"><span>Delivery</span><span>${escapeHtml(formatPrice(deliveryCharge))}</span></div>
        ${rushCharge ? `<div class="line"><span>Rush delivery</span><span>${escapeHtml(formatPrice(rushCharge))}</span></div>` : ''}
        <div class="line grand"><span>Total</span><span>${escapeHtml(formatPrice(total))}</span></div>
        ${advancePaid ? `<div class="line"><span>Advance paid</span><span>${escapeHtml(formatPrice(advancePaid))}</span></div><div class="due"><span>Due on delivery</span><span>${escapeHtml(formatPrice(due))}</span></div>` : advanceApplies ? `<div class="advance"><div class="row"><span>Advance due (30%)</span><span>${escapeHtml(formatPrice(advanceDue))}</span></div><p>Due after your design draft is approved.</p></div>` : `<div class="due"><span>Amount due</span><span>${escapeHtml(formatPrice(due))}</span></div>`}
      </div>
    </section>
    <footer class="foot">${escapeHtml(SITE.name)} · ${escapeHtml(SITE.email)} · ${escapeHtml(SITE.whatsapp)}</footer>
  </main>`
  return { style, body }
}

// Full standalone document, for an iframe's srcdoc preview.
export function buildInvoiceDocument(order) {
  const { style, body } = buildInvoiceHtml(order)
  return `<!doctype html><html><head><meta charset="utf-8"><style>${style}html,body{overflow:hidden;width:800px}</style></head><body>${body}</body></html>`
}
