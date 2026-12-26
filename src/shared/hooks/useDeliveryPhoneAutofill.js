import { useRef, useState } from 'react'
import useAsync from './useAsync'
import { ordersApi } from '../services/contentService'
import { lookupDeliveryByPhone, normalizePhoneKey } from '../utils/customerAutofill'

// Shared returning-customer delivery lookup for single-product order pages.
// Checks only the signed-in user's own orders + their local device delivery book.
export default function useDeliveryPhoneAutofill(uid) {
  const ownOrders = useAsync(
    () => (uid && ordersApi?.mine ? ordersApi.mine(uid).catch(() => []) : Promise.resolve([])),
    [uid],
  ).data ?? []
  const lastKeyRef = useRef('')
  const [autofilled, setAutofilled] = useState(false)

  const tryAutofill = (phoneValue, apply) => {
    const key = normalizePhoneKey(phoneValue)
    if (key.length < 10 || lastKeyRef.current === key) return false
    const match = lookupDeliveryByPhone(phoneValue, ownOrders)
    if (!match) return false
    lastKeyRef.current = key
    apply(match)
    setAutofilled(true)
    return true
  }

  return { autofilled, setAutofilled, tryAutofill }
}
