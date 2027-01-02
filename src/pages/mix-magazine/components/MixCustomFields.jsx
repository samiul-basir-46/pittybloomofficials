import { FileText, Type } from 'lucide-react'

export default function MixCustomFields({
  slotUid,
  customFields = [],
  textsBySlot,
  lang,
  testIdPrefix = '',
  onChangeText,
}) {
  if (!Array.isArray(customFields) || !customFields.length) return null
  const slotTexts = textsBySlot[slotUid] || {}

  return (
    <div
      data-testid={testIdPrefix ? `${testIdPrefix}-custom-fields` : undefined}
      className="space-y-2.5 border-t border-sand/70 pt-3"
    >
      {customFields.map((field) => (
        <label key={field.id} className="block">
          <span className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-ink/75">
            {field.kind === 'name' ? (
              <Type size={12} className="text-brand" />
            ) : (
              <FileText size={12} className="text-brand" />
            )}
            <span>{lang === 'bn' ? field.labelBn : field.label}</span>
          </span>
          {field.kind === 'notes' ? (
            <textarea
              rows={2}
              value={slotTexts[field.id] || ''}
              placeholder={lang === 'bn' ? field.placeholderBn : field.placeholder}
              onChange={(event) => onChangeText(slotUid, field.id, event.target.value)}
              className="w-full rounded-xl border border-sand bg-cream/40 px-3 py-2 text-xs text-ink placeholder:text-ink/35 focus:border-brand focus:bg-white focus:outline-none sm:text-sm"
            />
          ) : (
            <input
              type="text"
              value={slotTexts[field.id] || ''}
              placeholder={lang === 'bn' ? field.placeholderBn : field.placeholder}
              onChange={(event) => onChangeText(slotUid, field.id, event.target.value)}
              className="w-full rounded-xl border border-sand bg-cream/40 px-3 py-2 text-xs text-ink placeholder:text-ink/35 focus:border-brand focus:bg-white focus:outline-none sm:text-sm"
            />
          )}
        </label>
      ))}
    </div>
  )
}
