import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, Zap } from 'lucide-react'
import Button from '../shared/ui/Button'
import { findUnoptimizedCatalogImages, optimizeCatalogThumbnails } from '../shared/services/catalogImageStore'

export default function ThumbnailOptimizerBanner({ urls = [], label = 'design images' }) {
  const [missing, setMissing] = useState([])
  const [checking, setChecking] = useState(false)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState({ completed: 0, total: 0 })
  const [doneMessage, setDoneMessage] = useState('')
  const [error, setError] = useState('')
  const urlKey = [...new Set(urls.filter(Boolean))].sort().join('|')

  useEffect(() => {
    if (!urlKey) { setMissing([]); return undefined }
    let active = true
    setChecking(true)
    setDoneMessage('')
    findUnoptimizedCatalogImages(urlKey.split('|'))
      .then((list) => { if (active) setMissing(list) })
      .finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [urlKey])

  const runOptimize = async () => {
    if (running || !missing.length) return
    setRunning(true)
    setError('')
    setDoneMessage('')
    setProgress({ completed: 0, total: missing.length })
    try {
      const result = await optimizeCatalogThumbnails(missing, {
        onProgress: ({ completed, total }) => setProgress({ completed, total }),
      })
      setMissing([])
      setDoneMessage(
        result.failed
          ? `Optimized ${result.optimized} of ${result.total} ${label} (${result.failed} skipped).`
          : `All ${result.optimized} ${label} now have fast mobile thumbnails for iPhone.`
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not optimize thumbnails right now.')
    } finally {
      setRunning(false)
    }
  }

  if (checking || (!missing.length && !doneMessage && !error)) return null

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sand bg-cream/80 px-4 py-3 text-sm">
      <div className="flex min-w-0 items-center gap-2.5">
        {doneMessage ? (
          <CheckCircle2 size={18} className="shrink-0 text-emerald-700" />
        ) : (
          <Zap size={18} className="shrink-0 text-brand" />
        )}
        <div className="min-w-0">
          {doneMessage ? (
            <p className="font-medium text-emerald-800">{doneMessage}</p>
          ) : error ? (
            <p className="font-medium text-red-700">{error}</p>
          ) : (
            <>
              <p className="font-semibold text-ink">
                {missing.length} existing {label} can load much faster on iPhone
              </p>
              <p className="text-xs text-ink/60">
                Creates lightweight 320px thumbnails in Cloudflare R2 without changing your original full-size designs.
              </p>
            </>
          )}
        </div>
      </div>
      {missing.length > 0 && (
        <Button type="button" size="sm" onClick={runOptimize} disabled={running} className="shrink-0 gap-1.5">
          {running ? (
            <>
              <Loader2 size={15} className="animate-spin" />
              Optimizing {progress.completed}/{progress.total}…
            </>
          ) : (
            <>
              <Zap size={15} /> Optimize for iPhone
            </>
          )}
        </Button>
      )}
    </div>
  )
}
