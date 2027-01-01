import type { ReactNode } from 'react'

export const labelCls = 'text-xs font-bold uppercase tracking-wide text-muted'

export const inputBase =
  'w-full rounded-xl border border-line bg-bg2/60 px-3.5 text-base text-fg placeholder:text-muted/70 focus:border-coral/70 focus:outline-none focus:ring-2 focus:ring-coral/30'

export const inputCls = `${inputBase} py-2.5`

export function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className={`block ${labelCls}`}>
        {label}
      </label>
      {children}
    </div>
  )
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="text-sm font-medium text-[#b40f30] dark:text-[#ff8a73]">
      {children}
    </p>
  )
}

/** The larger error box used for whole forms. */
export function FormError({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <p role="alert" className={`${className} rounded-xl bg-[#d4143a]/10 p-3 text-sm font-medium text-[#b40f30] dark:text-[#ff8a73]`.trim()}>
      {children}
    </p>
  )
}
