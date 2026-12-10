import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Building2, Check, Plus, Trash2, Wallet } from 'lucide-react'
import Button from '../shared/ui/Button'
import { useSettings } from '../shared/context/SettingsContext'
import { resolveAdvancePaymentSettings } from '../shared/utils/advancePayment'
import { inputClass } from './classes'

const newMethod = () => ({
  id: `method-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  name: '',
  number: '',
  accountType: 'Personal (Send Money)',
  enabled: true,
})

const newBankAccount = () => ({
  id: `bank-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  bankName: '',
  accountName: '',
  accountNumber: '',
  branchName: '',
  enabled: true,
})

const Section = ({ title, hint, right, children }) => (
  <section className="rounded-2xl border border-sand bg-white p-5 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="font-serif text-xl">{title}</h2>
        {hint && <p className="mt-1 text-xs leading-5 text-ink/55">{hint}</p>}
      </div>
      {right}
    </div>
    <div className="mt-5 space-y-4">{children}</div>
  </section>
)

export default function AdvancePaymentSettingsPage() {
  const { settings, save } = useSettings()
  const [form, setForm] = useState(() => resolveAdvancePaymentSettings(settings))
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const savingRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  useEffect(() => {
    if (!dirty) setForm(resolveAdvancePaymentSettings(settings))
  }, [settings, dirty])

  const patch = (updates) => {
    setForm((current) => ({ ...current, ...(typeof updates === 'function' ? updates(current) : updates) }))
    setDirty(true)
    setStatus('')
    setError('')
  }

  const updateMethod = (id, key, value) => {
    patch((current) => ({
      methods: current.methods.map((method) => (method.id === id ? { ...method, [key]: value } : method)),
    }))
  }

  const addMethod = () => {
    patch((current) => ({ methods: [...current.methods, newMethod()] }))
  }

  const removeMethod = (id) => {
    patch((current) => (current.methods.length <= 1 ? {} : { methods: current.methods.filter((method) => method.id !== id) }))
  }

  const updateBank = (id, key, value) => {
    patch((current) => ({
      bankAccounts: current.bankAccounts.map((bank) => (bank.id === id ? { ...bank, [key]: value } : bank)),
    }))
  }

  const addBank = () => {
    patch((current) => ({ bankPaymentEnabled: true, bankAccounts: [...current.bankAccounts, newBankAccount()] }))
  }

  const removeBank = (id) => {
    patch((current) => ({ bankAccounts: current.bankAccounts.filter((bank) => bank.id !== id) }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (savingRef.current) return
    setError('')

    const cleanedMethods = form.methods.map((method) => ({
      ...method,
      name: String(method.name || '').trim().slice(0, 40),
      number: String(method.number || '').trim().slice(0, 80),
      accountType: String(method.accountType || 'Personal (Send Money)').trim().slice(0, 60),
      enabled: Boolean(method.enabled),
    }))
    if (cleanedMethods.some((m) => !m.name || !m.number)) {
      setError('Enter both a name and account number for every mobile banking method.')
      return
    }

    const cleanedBanks = form.bankAccounts.map((bank) => ({
      ...bank,
      bankName: String(bank.bankName || '').trim().slice(0, 80),
      accountName: String(bank.accountName || '').trim().slice(0, 100),
      accountNumber: String(bank.accountNumber || '').trim().slice(0, 60),
      branchName: String(bank.branchName || '').trim().slice(0, 80),
      enabled: Boolean(bank.enabled),
    }))

    if (cleanedBanks.some((b) => !b.bankName || !b.accountName || !b.accountNumber || !b.branchName)) {
      setError('Fill in Bank Name, Account Name, Account Number, and Branch Name for every bank account.')
      return
    }

    const hasEnabledMobile = cleanedMethods.some((m) => m.enabled)
    const hasEnabledBank = Boolean(form.bankPaymentEnabled) && cleanedBanks.some((b) => b.enabled)
    if (form.bankPaymentEnabled && !hasEnabledBank) {
      setError('Add and enable at least one bank account, or turn off Bank Payment.')
      return
    }
    if (!hasEnabledMobile && !hasEnabledBank) {
      setError('Keep at least one payment method enabled for customers.')
      return
    }

    const bkash = cleanedMethods.find((m) => /bkash/i.test(m.name))
    const nagad = cleanedMethods.find((m) => /nagad/i.test(m.name))

    savingRef.current = true
    setSaving(true)
    try {
      await save({
        ...settings,
        advancePaymentMethods: cleanedMethods,
        bkashNumber: bkash?.number || settings.bkashNumber || '',
        nagadNumber: nagad?.number || settings.nagadNumber || '',
        paymentAccountType: bkash?.accountType || nagad?.accountType || settings.paymentAccountType || 'Personal (Send Money)',
        bankPaymentEnabled: Boolean(form.bankPaymentEnabled),
        bankAccounts: cleanedBanks,
        allowPayLater: Boolean(form.allowPayLater),
        paymentInstructions: String(form.instructions || '').trim(),
        paymentConfirmationMessage: String(form.confirmationMessage || '').trim(),
      })
      if (!mountedRef.current) return
      setDirty(false)
      setStatus('saved')
    } catch (caught) {
      if (mountedRef.current) {
        setError(caught instanceof Error ? caught.message : 'Could not save advance payment settings.')
      }
    } finally {
      savingRef.current = false
      if (mountedRef.current) setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link to="/admin/advance-payments" className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
            <ArrowLeft size={15} /> Advance Payments
          </Link>
          <h1 className="font-serif text-3xl">Advance Payment Settings</h1>
          <p className="mt-1 text-sm text-ink/60">
            Manage bKash, Nagad, Bank Payment accounts, and customer payment options. Changes sync live to the Payment Page.
          </p>
        </div>
      </div>

      <Section
        title="Mobile banking methods"
        hint="Customers see all enabled bKash / Nagad / mobile banking accounts with a one-click copy button."
      >
        <div className="space-y-3">
          {form.methods.map((method, index) => (
            <div key={method.id} className="rounded-xl border border-sand bg-[#FFFEFC] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wallet size={16} className="text-brand" />
                  <span className="text-sm font-semibold">Method #{index + 1}{method.name ? ` · ${method.name}` : ''}</span>
                </div>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink/75">
                    <input
                      type="checkbox"
                      checked={Boolean(method.enabled)}
                      onChange={(e) => updateMethod(method.id, 'enabled', e.target.checked)}
                      className="size-4 accent-brand"
                    />
                    Enabled
                  </label>
                  {form.methods.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove ${method.name || 'payment method'}`}
                      onClick={() => removeMethod(method.id)}
                      className="grid size-8 place-items-center rounded-lg text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block text-xs font-medium text-ink/70">
                  Method name *
                  <input
                    required
                    value={method.name}
                    onChange={(e) => updateMethod(method.id, 'name', e.target.value)}
                    placeholder="e.g. bKash, Nagad, Rocket"
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <label className="block text-xs font-medium text-ink/70">
                  Account number *
                  <input
                    required
                    value={method.number}
                    onChange={(e) => updateMethod(method.id, 'number', e.target.value)}
                    placeholder="e.g. 01XXXXXXXXX"
                    className={`${inputClass} mt-1 font-mono`}
                  />
                </label>
                <label className="block text-xs font-medium text-ink/70">
                  Account type
                  <input
                    value={method.accountType}
                    onChange={(e) => updateMethod(method.id, 'accountType', e.target.value)}
                    placeholder="Personal (Send Money)"
                    className={`${inputClass} mt-1`}
                  />
                </label>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={addMethod}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-brand/30 px-4 text-sm font-semibold text-brand hover:bg-cream"
        >
          <Plus size={16} /> Add mobile banking method
        </button>
      </Section>

      <Section
        title="Bank Payment accounts"
        hint="Enable Bank Payment and manage one or more bank accounts. Customers can view all details and copy the account number."
        right={
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-sand bg-[#FFFEFC] px-3.5 py-2 text-xs font-semibold text-ink">
            <input
              type="checkbox"
              checked={Boolean(form.bankPaymentEnabled)}
              onChange={(e) => {
                const enabled = e.target.checked
                patch((current) => ({
                  bankPaymentEnabled: enabled,
                  bankAccounts: enabled && current.bankAccounts.length === 0 ? [newBankAccount()] : current.bankAccounts,
                }))
              }}
              className="size-4 accent-brand"
            />
            Enable Bank Payment
          </label>
        }
      >
        {form.bankAccounts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-sand bg-cream/60 p-4 text-xs text-ink/60">
            No bank accounts added yet. Click “Add bank account” below to configure Bank Payment.
          </p>
        ) : (
          <div className="space-y-3">
            {form.bankAccounts.map((bank, index) => (
              <div key={bank.id} className="rounded-xl border border-sand bg-[#FFFEFC] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 size={16} className="text-brand" />
                    <span className="text-sm font-semibold">Bank Account #{index + 1}{bank.bankName ? ` · ${bank.bankName}` : ''}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink/75">
                      <input
                        type="checkbox"
                        checked={Boolean(bank.enabled)}
                        onChange={(e) => updateBank(bank.id, 'enabled', e.target.checked)}
                        className="size-4 accent-brand"
                      />
                      Enabled
                    </label>
                    <button
                      type="button"
                      aria-label={`Remove ${bank.bankName || 'bank account'}`}
                      onClick={() => removeBank(bank.id)}
                      className="grid size-8 place-items-center rounded-lg text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-ink/70">
                    Bank Name *
                    <input
                      required
                      value={bank.bankName}
                      onChange={(e) => updateBank(bank.id, 'bankName', e.target.value)}
                      placeholder="e.g. Dutch-Bangla Bank PLC"
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className="block text-xs font-medium text-ink/70">
                    Account Name *
                    <input
                      required
                      value={bank.accountName}
                      onChange={(e) => updateBank(bank.id, 'accountName', e.target.value)}
                      placeholder="e.g. PittyBloom Studio"
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className="block text-xs font-medium text-ink/70">
                    Account Number *
                    <input
                      required
                      value={bank.accountNumber}
                      onChange={(e) => updateBank(bank.id, 'accountNumber', e.target.value)}
                      placeholder="e.g. 1234567890123"
                      className={`${inputClass} mt-1 font-mono`}
                    />
                  </label>
                  <label className="block text-xs font-medium text-ink/70">
                    Branch Name *
                    <input
                      required
                      value={bank.branchName}
                      onChange={(e) => updateBank(bank.id, 'branchName', e.target.value)}
                      placeholder="e.g. Dhanmondi Branch, Dhaka"
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={addBank}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-brand/30 px-4 text-sm font-semibold text-brand hover:bg-cream"
        >
          <Plus size={16} /> Add bank account
        </button>
      </Section>

      <Section
        title="Customer options & messages"
        hint="Customize the guidance shown when customers choose Pay Now or submit payment proof."
      >
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-sand bg-[#FFFEFC] p-3.5">
          <input
            type="checkbox"
            checked={Boolean(form.allowPayLater)}
            onChange={(e) => patch({ allowPayLater: e.target.checked })}
            className="mt-0.5 size-4 accent-brand"
          />
          <div>
            <span className="block text-sm font-semibold text-ink">Allow “Pay Later” after placing an order</span>
            <span className="mt-0.5 block text-xs leading-5 text-ink/60">
              When enabled, both Guest and Google Login customers see both Pay Now and Pay Later buttons after ordering.
            </span>
          </div>
        </label>

        <label className="block text-sm font-medium text-ink">
          Payment instructions
          <textarea
            rows={2}
            value={form.instructions}
            onChange={(e) => patch({ instructions: e.target.value })}
            className={`${inputClass} mt-1.5`}
          />
        </label>

        <label className="block text-sm font-medium text-ink">
          Confirmation message after submission
          <textarea
            rows={3}
            value={form.confirmationMessage}
            onChange={(e) => patch({ confirmationMessage: e.target.value })}
            className={`${inputClass} mt-1.5`}
          />
        </label>
      </Section>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-sand bg-white/95 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:left-64">
        <div className="mx-auto flex max-w-4xl items-center gap-4">
          <Button type="submit" size="sm" disabled={saving || !dirty}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
          {dirty && !status && <span className="text-sm text-amber-600">Unsaved changes</span>}
          {status === 'saved' && !dirty && (
            <span className="flex items-center gap-1 text-sm text-green-600">
              <Check size={16} /> Saved
            </span>
          )}
        </div>
      </div>
    </form>
  )
}
