import { AlertTriangle, Loader2 } from 'lucide-react'
import Button from '../../../shared/ui/Button'
import MagazineSizePreview from '../MagazineSizePreview'

export default function ManualOrderModals({
  previewDesign,
  onClosePreviewDesign,
  magazineSizePreviewOpen,
  onCloseMagazineSizePreview,
  leaveConfirm,
  onCancelLeave,
  onConfirmLeave,
  submitting,
  uploadStatus,
  progress,
}) {
  return (
    <>
      {previewDesign && (
        <div role="dialog" aria-modal="true" aria-label={previewDesign.name || 'Frame design'} className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4" onClick={onClosePreviewDesign}>
          <figure className="w-full max-w-lg" onClick={(event) => event.stopPropagation()}>
            <img src={previewDesign.image} alt={previewDesign.name || 'Frame design'} className="max-h-[80vh] w-full rounded-2xl bg-white object-contain" />
            {previewDesign.name && <figcaption className="mt-2 text-center text-sm font-medium text-white">{previewDesign.name}</figcaption>}
            <button type="button" onClick={onClosePreviewDesign} className="mt-3 block w-full rounded-xl bg-white py-2.5 text-sm font-semibold">Close</button>
          </figure>
        </div>
      )}

      {magazineSizePreviewOpen && <MagazineSizePreview onClose={onCloseMagazineSizePreview} />}

      {leaveConfirm && (
        <div className="fixed inset-0 z-[110] grid place-items-center bg-ink/55 p-4 backdrop-blur-[2px]" role="presentation" onClick={onCancelLeave}>
          <section role="alertdialog" aria-modal="true" aria-labelledby="leave-order-title" aria-describedby="leave-order-description" onClick={(event) => event.stopPropagation()} className="w-full max-w-sm rounded-2xl border border-sand bg-white p-6 shadow-2xl sm:p-7">
            <div className="mx-auto grid size-12 place-items-center rounded-full bg-[#FDF2F2] text-brand"><AlertTriangle size={24} /></div>
            <h2 id="leave-order-title" className="mt-4 text-center font-serif text-2xl text-brand">Leave your order?</h2>
            <p id="leave-order-description" className="mt-2 text-center text-sm leading-6 text-ink/70">You have unsaved order details. If you leave now, your selected products and filled information will be cleared.</p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row-reverse">
              <Button type="button" onClick={onCancelLeave} className="min-h-11 w-full justify-center">Stay on order</Button>
              <Button type="button" variant="outline" onClick={onConfirmLeave} className="min-h-11 w-full justify-center border-red-200 text-red-700 hover:bg-red-50">Leave order</Button>
            </div>
          </section>
        </div>
      )}

      {submitting && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-ink/55 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="order-upload-title" aria-describedby="order-upload-description" className="w-full max-w-md rounded-2xl border border-sand bg-white p-6 shadow-2xl sm:p-8">
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-cream text-brand"><Loader2 size={27} className="animate-spin" /></div>
            <h2 id="order-upload-title" className="mt-4 text-center font-serif text-2xl">{uploadStatus.total > uploadStatus.completed ? 'Uploading your photos' : 'Saving your order'}</h2>
            <p id="order-upload-description" className="mt-2 text-center text-sm leading-6 text-ink/65">Please keep this page open. Don’t close or refresh it until your photos finish uploading and your order is confirmed.</p>
            {uploadStatus.total > 0 && (
              <div className="mt-6">
                <div className="mb-2 flex justify-between text-xs font-medium text-ink/60"><span>Photos uploaded</span><span>{uploadStatus.completed} / {uploadStatus.total}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-sand"><div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${Math.min(100, Math.round(uploadStatus.completed / uploadStatus.total * 100))}%` }} /></div>
              </div>
            )}
            <p role="status" aria-live="polite" className="mt-4 text-center text-xs text-ink/55">{progress}</p>
          </section>
        </div>
      )}
    </>
  )
}
