import { useCallback, useEffect, useState } from 'react'
import * as contentService from '../services/contentService'
import { isProductStockOut, normalizeProductStock, stockOutNote } from '../utils/productStock'

export default function useProductStock() {
  const [stock, setStock] = useState({})
  const [loading, setLoading] = useState(() => typeof contentService.getProductStock === 'function')
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    if (typeof contentService.getProductStock !== 'function') {
      setStock({})
      setLoading(false)
      return {}
    }
    setLoading(true)
    setError(null)
    try {
      const next = normalizeProductStock(await contentService.getProductStock())
      setStock(next)
      return next
    } catch (cause) {
      setError(cause)
      return {}
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    if (typeof contentService.getProductStock !== 'function') {
      setLoading(false)
      return undefined
    }
    contentService.getProductStock()
      .then((next) => { if (active) setStock(normalizeProductStock(next)) })
      .catch((cause) => { if (active) setError(cause) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  return {
    stock,
    loading,
    error,
    reload: load,
    isStockOut: (key) => isProductStockOut(stock, key),
    noteFor: (key) => stockOutNote(stock, key),
  }
}
