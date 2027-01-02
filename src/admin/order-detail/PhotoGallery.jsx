import { useEffect, useMemo, useState } from 'react'
import { ArrowDownToLine } from 'lucide-react'
import { photoStore } from '../../pages/order/lib/photoStore'
import { adminAuth } from '../../shared/services/firebaseClient'
import { useAdminAuth } from '../AdminAuthContext'

const EMPTY_PHOTO_FILES = []

export default function PhotoGallery({ photos }) {
  const { user } = useAdminAuth()
  const pageSize = 12
  const [urls, setUrls] = useState({})
  const [preview, setPreview] = useState(null)
  const [page, setPage] = useState(0)
  const [loadingPhotos, setLoadingPhotos] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [retry, setRetry] = useState(0)
  // Browsers (Chrome/Edge/Firefox) cannot draw iPhone HEIC/HEIF photos. The file is fine; it only needs downloading.
  const [unreadable, setUnreadable] = useState({})
  const files = photos?.files ?? EMPTY_PHOTO_FILES
  const pageCount = Math.ceil(files.length / pageSize)
  const visibleFiles = useMemo(() => files.slice(page * pageSize, (page + 1) * pageSize), [files, page])

  useEffect(() => setPage(0), [files])
  useEffect(() => {
    if (!user) {
      setUrls({})
      setPhotoError('Sign in with the admin account to view order photos.')
      return undefined
    }
    let active = true
    setLoadingPhotos(true)
    setPhotoError('')
    Promise.all(visibleFiles.map(async (file) => [file.id, await photoStore.getUrl(file.id, file.storageKey, adminAuth)]))
      .then((entries) => {
        if (!active) return
        setUrls((current) => ({ ...current, ...Object.fromEntries(entries) }))
        if (entries.some(([, url]) => !url)) setPhotoError('Some photos could not load. Check the admin account and try again.')
      })
      .catch((error) => { if (active) setPhotoError(`${error instanceof Error ? error.message : 'Photos could not load.'} Check the admin account and try again.`) })
      .finally(() => { if (active) setLoadingPhotos(false) })
    return () => { active = false }
  }, [visibleFiles, user?.uid, retry])

  if (!files.length) return photos?.count ? <p className="mt-3 text-xs text-ink/55">{photos.count} photo{photos.count === 1 ? '' : 's'} selected; files are unavailable on this device.</p> : null

  const download = (file) => {
    if (!urls[file.id]) return
    const anchor = document.createElement('a')
    anchor.href = urls[file.id]
    anchor.download = file.name || 'order-photo'
    anchor.click()
  }

  return <>
    {photoError && <div role={user ? 'alert' : 'status'} className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sand bg-[#FFFAF8] p-3 text-xs text-ink/70">
      <span>{photoError}{loadingPhotos && ' Loading…'}</span>
      {user && <button type="button" onClick={() => setRetry((current) => current + 1)} className="min-h-9 rounded-lg border border-sand bg-white px-3 font-semibold text-brand">Try again</button>}
    </div>}
    <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-2.5 xl:grid-cols-6">
      {visibleFiles.map((file) => {
        const coverLabel = file.id === photos.frontId || file.name === photos.front
          ? 'Front cover'
          : file.id === photos.backId || file.name === photos.back
            ? 'Back cover'
            : ''
        return <div key={file.id} className="min-w-0">
          <button type="button" onClick={() => urls[file.id] && !unreadable[file.id] && setPreview({ ...file, url: urls[file.id] })} className="relative block aspect-square w-full overflow-hidden rounded-xl border border-sand bg-cream text-left">
            {urls[file.id] && unreadable[file.id] ? <span className="grid h-full place-content-center gap-1 px-2 text-center text-[11px] leading-4 text-ink/60"><span className="font-bold text-brand">{(String(file.name).split('.').pop() || file.type || 'IMAGE').slice(0, 5).toUpperCase()}</span>Can’t preview in this browser. Download to open.</span> : urls[file.id] ? <img src={urls[file.id]} alt={file.name} onError={() => setUnreadable((current) => ({ ...current, [file.id]: true }))} className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center px-2 text-center text-xs text-ink/50">Preview unavailable</span>}
            {coverLabel && <span className={`absolute left-1.5 top-1.5 rounded-md px-2 py-1 text-[10px] font-bold text-white shadow-sm ${coverLabel === 'Front cover' ? 'bg-brand' : 'bg-ink/80'}`}>{coverLabel}</span>}
          </button>
          <div className="mt-1.5 flex items-center justify-between gap-2"><span className="truncate text-xs text-ink/65" title={file.name}>{file.name}</span><button type="button" aria-label={`Download ${file.name}`} disabled={!urls[file.id]} onClick={() => download(file)} className="grid size-8 shrink-0 place-items-center rounded-lg border border-sand text-brand hover:bg-cream disabled:opacity-40"><ArrowDownToLine size={15} /></button></div>
        </div>
      })}
    </div>
    {pageCount > 1 && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-sand pt-3">
      <span className="text-xs text-ink/55">Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, files.length)} of {files.length} photos</span>
      <div className="flex gap-2">
        <button type="button" disabled={page === 0} onClick={() => setPage((current) => current - 1)} className="min-h-9 rounded-lg border border-sand px-3 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
        <button type="button" disabled={page >= pageCount - 1} onClick={() => setPage((current) => current + 1)} className="min-h-9 rounded-lg border border-sand px-3 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40">Next</button>
      </div>
    </div>}
    {preview && <div role="dialog" aria-modal="true" aria-label={`Preview ${preview.name}`} onClick={() => setPreview(null)} className="fixed inset-0 z-[90] grid place-items-center bg-black/80 p-4"><button type="button" onClick={() => setPreview(null)} className="absolute right-5 top-5 rounded-full bg-white px-4 py-2 text-sm font-semibold">Close</button><img src={preview.url} alt={preview.name} className="max-h-[88vh] max-w-full rounded-xl object-contain" /></div>}
  </>
}
