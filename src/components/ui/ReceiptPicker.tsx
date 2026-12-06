import { useRef, useState } from "react"
import { Camera, Loader2, Receipt, X } from "lucide-react"
import { prepareReceipt } from "../../lib/receiptImage"

/**
 * "Add bill picture" for an expense. Optional: nothing is needed to save the expense without it. Tapping the button
 * opens the camera or the photo library; the picture is uploaded straight away and `onChange` gets its address
 * (or null when it is taken off). `upload` is the manager's or the admin's upload call.
 */
export function ReceiptPicker({
  value,
  onChange,
  upload,
  onBusy,
}: {
  value: string | null
  onChange: (url: string | null) => void
  upload: (file: File) => Promise<string>
  /** Tells the form a picture is on its way, so Save can wait for it. */
  onBusy?: (busy: boolean) => void
}) {
  const input = useRef<HTMLInputElement | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const pick = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    onBusy?.(true)
    setError(null)
    try {
      onChange(await upload(await prepareReceipt(file)))
    } catch (e) {
      setError(e instanceof Error ? e.message : "The picture could not be uploaded. Please try again.")
    } finally {
      setBusy(false)
      onBusy?.(false)
      if (input.current) input.current.value = "" // so the same photo can be chosen again
    }
  }

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(event) => void pick(event.target.files?.[0])}
      />
      {value ? (
        <div className="flex items-center gap-3 rounded-sm border border-[var(--border)] bg-[var(--surface-soft)] p-2.5">
          <a href={value} target="_blank" rel="noreferrer" aria-label="Open the bill picture" className="shrink-0">
            <img src={value} alt="Bill" className="h-14 w-14 rounded-sm object-cover" />
          </a>
          <div className="min-w-0 flex-1 text-xs text-[var(--text-secondary)]">Bill picture added</div>
          <button
            type="button"
            disabled={busy}
            className="h-9 shrink-0 rounded-sm border border-[var(--border)] px-3 text-[10px] uppercase tracking-widest text-[var(--text-muted)] active:opacity-70"
            onClick={() => input.current?.click()}
          >
            Change
          </button>
          <button
            type="button"
            aria-label="Remove the bill picture"
            disabled={busy}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[var(--border)] text-[var(--text-muted)] active:opacity-70"
            onClick={() => onChange(null)}
          >
            <X size={15} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-sm border border-dashed border-[var(--border)] bg-[var(--surface-soft)] text-xs uppercase tracking-widest text-[var(--text-secondary)] active:opacity-70"
          onClick={() => input.current?.click()}
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Camera size={15} />}
          {busy ? "Uploading…" : "Add bill picture"}
          {!busy && <span className="text-[10px] normal-case tracking-normal text-[var(--text-muted)]">(optional)</span>}
        </button>
      )}
      {error && (
        <div role="alert" className="mt-2 text-xs leading-snug text-[#E06060]">
          {error}
          <div className="mt-0.5 text-[var(--text-muted)]">The picture is optional: you can save without it and add it later by editing.</div>
        </div>
      )}
    </div>
  )
}

/** A small "Bill" chip on an expense row that opens the picture. */
export function ReceiptLink({ url }: { url: string | null | undefined }) {
  if (!url) return null
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex h-6 items-center gap-1 rounded-full border border-[var(--border)] px-2 text-[9px] uppercase tracking-widest text-[var(--text-secondary)]"
    >
      <Receipt size={11} /> Bill
    </a>
  )
}
