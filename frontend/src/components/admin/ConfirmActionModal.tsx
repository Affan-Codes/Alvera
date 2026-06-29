import { useMemo, useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"

interface ConfirmActionModalProps {
  title: string
  description: string
  consequence?: string
  requireReason?: boolean
  confirmLabel: string
  onConfirm: (reason?: string) => Promise<void>
  isDestructive?: boolean
  trigger?: React.ReactNode
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function ConfirmActionModal({
  title,
  description,
  consequence = "This action cannot be undone.",
  requireReason = false,
  confirmLabel,
  onConfirm,
  isDestructive = false,
  trigger,
  open,
  onOpenChange,
}: ConfirmActionModalProps) {
  const [reason, setReason] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isControlled = open !== undefined && onOpenChange !== undefined
  const [internalOpen, setInternalOpen] = useState(false)
  const actualOpen = isControlled ? open : internalOpen
  const setOpen = isControlled ? onOpenChange! : setInternalOpen

  const canConfirm = useMemo(() => {
    if (!requireReason) return true
    return reason.trim().length >= 10
  }, [requireReason, reason])

  async function handleConfirm() {
    if (!canConfirm || isSubmitting) return
    setIsSubmitting(true)
    try {
      await onConfirm(requireReason ? reason.trim() : undefined)
      setReason("")
      setOpen(false)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog
      open={actualOpen}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) setReason("")
        setOpen(nextOpen)
      }}
    >
      {trigger ? <DialogTrigger asChild>{trigger}</DialogTrigger> : null}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="text-[color:var(--color-text-body)]">
            {description}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-sm text-[color:var(--color-text-secondary)]">
          <p>{consequence}</p>
          {requireReason && (
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.2em] text-[color:var(--color-text-tertiary)]">
                Reason
              </p>
              <Textarea
                rows={4}
                placeholder="Provide a detailed reason (min 10 characters)"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
              <p className="text-xs text-[color:var(--color-text-tertiary)]">
                {reason.trim().length}/10 characters
              </p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            variant={isDestructive ? "destructive" : "default"}
            onClick={() => void handleConfirm()}
            disabled={!canConfirm || isSubmitting}
          >
            {isSubmitting ? <Loader2 className="mr-2 size-4 animate-spin" /> : null}
            {isSubmitting ? "Working..." : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
