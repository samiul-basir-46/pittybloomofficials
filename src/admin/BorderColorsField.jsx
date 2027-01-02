import { Plus, Trash2 } from 'lucide-react'
import { inputClass } from './classes'

const newColorId = () => `color-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

const QUICK_PRESETS = [
  { name: 'Black', hex: '#1C1917' },
  { name: 'White', hex: '#FFFFFF' },
  { name: 'Wood Brown', hex: '#7A4E2D' },
  { name: 'Gold', hex: '#C9A24B' },
]

// Per-frame border color options editor used inside each Frame item in Admin > Frame settings.
// Each frame keeps its own independent border color list alongside its own designs.
export default function BorderColorsField({ value, onChange }) {
  const list = Array.isArray(value)
    ? value.map((entry, index) => {
      if (typeof entry === 'string') return { id: `color-${index + 1}`, name: entry, hex: '#1C1917' }
      return {
        id: String(entry?.id || `color-${index + 1}`),
        name: String(entry?.name ?? ''),
        hex: /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(entry?.hex || '').trim()) ? String(entry.hex).trim() : '#1C1917',
      }
    })
    : []

  const update = (index, patch) => {
    onChange(list.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  const add = (preset = null) => {
    onChange([
      ...list,
      {
        id: newColorId(),
        name: preset?.name || '',
        hex: preset?.hex || '#1C1917',
      },
    ])
  }

  const remove = (index) => {
    onChange(list.filter((_, i) => i !== index))
  }

  const existingNames = new Set(list.map((row) => row.name.trim().toLowerCase()))
  const unusedPresets = QUICK_PRESETS.filter((preset) => !existingNames.has(preset.name.toLowerCase()))

  return (
    <div className="space-y-3 rounded-xl border border-sand bg-cream/40 p-3 sm:p-4">
      {list.length === 0 ? (
        <p className="text-xs leading-5 text-ink/60">
          No border colors set for this frame yet. Add options below if customers should choose a border color when ordering this frame.
        </p>
      ) : (
        <div className="space-y-2">
          {list.map((row, index) => (
            <div
              key={row.id}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-sand bg-white p-2 sm:flex-nowrap"
            >
              <label className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-sand bg-cream/40 px-2 py-1 text-xs font-medium text-ink/65">
                <input
                  type="color"
                  aria-label={`Border color swatch ${index + 1}`}
                  value={/^#[0-9a-f]{6}$/i.test(row.hex) ? row.hex : '#1C1917'}
                  onChange={(event) => update(index, { hex: event.target.value })}
                  className="size-6 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="hidden font-mono text-[11px] uppercase sm:inline">{row.hex}</span>
              </label>

              <input
                type="text"
                aria-label={`Border color name ${index + 1}`}
                placeholder="e.g. Black, White, Wood Brown, Gold"
                maxLength={60}
                value={row.name}
                onChange={(event) => update(index, { name: event.target.value })}
                className={`${inputClass} min-w-0 flex-1 !min-h-10 !py-1.5 !text-sm`}
              />

              <span className="hidden items-center gap-1.5 rounded-full border border-sand bg-cream/50 px-2.5 py-1 text-xs font-medium text-ink sm:inline-flex">
                <span
                  aria-hidden="true"
                  className="size-3.5 shrink-0 rounded-full border border-black/15"
                  style={{ backgroundColor: row.hex }}
                />
                <span className="max-w-24 truncate">{row.name.trim() || 'Preview'}</span>
              </span>

              <button
                type="button"
                aria-label={`Remove ${row.name.trim() || `border color ${index + 1}`}`}
                onClick={() => remove(index)}
                className="grid size-9 shrink-0 place-items-center rounded-lg border border-red-100 text-red-600 transition hover:bg-red-50"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
        </div>
      )}

      {unusedPresets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink/60">
          <span>Quick add:</span>
          {unusedPresets.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => add(preset)}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-sand bg-white px-2.5 py-1 font-medium text-ink transition hover:border-brand/40 hover:bg-cream"
            >
              <span
                aria-hidden="true"
                className="size-3 rounded-full border border-black/15"
                style={{ backgroundColor: preset.hex }}
              />
              + {preset.name}
            </button>
          ))}
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={() => add()}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-brand/25 bg-white px-3 text-xs font-semibold text-brand transition hover:bg-cream"
        >
          <Plus size={14} /> Add border color
        </button>
      </div>
    </div>
  )
}
