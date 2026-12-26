export function whatsappNumber(value = '') {
  const digits = String(value).replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('00') && digits.length > 9) return digits.slice(2)
  if (digits.startsWith('880')) return digits
  if (/^01[3-9]\d{8}$/.test(digits)) return `88${digits}`
  return digits
}
