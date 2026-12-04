import { useState } from "react"
import { Dialog } from "../../components/ui"
import { useBranchData } from "../../context/BranchDataContext"
import { staffApi } from "../../lib/api"
import { Session } from "../../types"

/**
 * "Delete this session?" for a session that was started by mistake and not billed yet. It asks first; deleting removes
 * the session completely (its services and products, and the customer when they were added only for it), so nothing
 * is left behind in today's numbers.
 */
export function DeleteOpenSession({ session, onClose }: { session: Session; onClose: () => void }) {
  const { refresh } = useBranchData()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <Dialog
      title="Delete this session?"
      message={
        error ??
        `${session.customerName}'s session was not billed yet. Deleting it removes it completely. This cannot be undone.`
      }
      confirmLabel={busy ? "Deleting…" : "Delete session"}
      cancelLabel="Keep it"
      variant="destructive"
      onCancel={() => !busy && onClose()}
      onConfirm={async () => {
        if (busy) return
        setBusy(true)
        setError(null)
        try {
          await staffApi.discardSession(session.id)
          await refresh()
          onClose()
        } catch (e) {
          setError(e instanceof Error ? e.message : "Could not delete the session. Please try again.")
          setBusy(false)
        }
      }}
    />
  )
}
