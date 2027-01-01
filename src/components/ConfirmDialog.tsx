import { Sheet } from './Sheet'

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      width="440px"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" data-autofocus onClick={onClose} className="rounded-xl border border-line px-4 py-2.5 text-sm font-bold hover:bg-track">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm()
              onClose()
            }}
            className="rounded-xl bg-[#b40f30] px-4 py-2.5 text-sm font-bold text-white hover:brightness-110"
          >
            {confirmLabel}
          </button>
        </div>
      }
    >
      <p className="text-muted">{message}</p>
    </Sheet>
  )
}
