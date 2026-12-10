// Copies text safely across desktop, Android, iOS Safari, and iOS Instagram/Facebook WKWebView.
export async function copyText(text) {
  const value = String(text ?? '')
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch {
    // fall through to the selection fallback
  }
  try {
    const box = document.createElement('textarea')
    box.value = value
    // 16px prevents iOS Safari auto-zoom; contentEditable + setSelectionRange is required on iOS WebKit.
    box.style.cssText = 'position:fixed;top:0;left:0;font-size:16px;opacity:0;pointer-events:none'
    document.body.appendChild(box)
    const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent || '')
    if (isIOS) {
      box.contentEditable = 'true'
      box.readOnly = false
      const range = document.createRange()
      range.selectNodeContents(box)
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
      box.setSelectionRange(0, value.length)
    } else {
      box.setAttribute('readonly', '')
      box.focus()
      box.select()
    }
    const ok = document.execCommand?.('copy') ?? false
    box.remove()
    return Boolean(ok)
  } catch {
    return false
  }
}
