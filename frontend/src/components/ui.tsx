import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Icon } from './Icon.tsx'

const LOOK = {
  solid: 'bg-ink text-paper hover:bg-black disabled:bg-line disabled:text-sub',
  accent: 'bg-accent text-white hover:bg-[#2348d8] disabled:bg-line disabled:text-sub',
  line: 'border border-ink hover:bg-ink hover:text-paper disabled:border-line disabled:text-sub disabled:hover:bg-transparent',
  quiet: 'border border-line bg-white hover:border-ink disabled:text-sub disabled:hover:border-line',
}
const base = 'inline-flex h-12 items-center justify-center gap-2 px-6 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed'

export function Button({ look = 'solid', className = '', busy, children, disabled, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof LOOK; busy?: boolean }) {
  return <button type="button" {...rest} disabled={disabled || busy} aria-busy={busy} className={`${base} ${LOOK[look]} ${className}`}>{children}</button>
}
export function ButtonLink({ to, look = 'solid', className = '', children, state }: { to: string; look?: keyof typeof LOOK; className?: string; children: ReactNode; state?: unknown }) {
  return <Link to={to} state={state} className={`${base} ${LOOK[look]} ${className}`}>{children}</Link>
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="border border-line bg-white p-6">
      <p className="font-semibold">{message}</p>
      {onRetry && <Button look="line" className="mt-4 h-10" onClick={onRetry}>다시 시도</Button>}
    </div>
  )
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="border-y border-line py-14"><p className="text-lg font-semibold">{title}</p><div className="mt-2 text-sub">{children}</div></div>
}

/** 접고 펼치는 영역 */
export function Fold({ title, aside, open, children, onToggle }: { title: string; aside?: ReactNode; open?: boolean; children: ReactNode; onToggle?: (open: boolean) => void }) {
  return (
    <details open={open} onToggle={(e) => onToggle?.(e.currentTarget.open)} className="group border-t border-line">
      <summary className="flex h-14 list-none items-center gap-3 font-semibold">
        {title}<span className="ml-auto text-sm font-normal text-sub">{aside}</span>
        <span className="transition-transform group-open:rotate-180"><Icon name="chevron" size={18} /></span>
      </summary>
      <div className="pb-6">{children}</div>
    </details>
  )
}

export function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (open && d && !d.open) d.showModal()
    if (!open && d?.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose() }} aria-label={title}
      className="m-auto max-h-[88dvh] w-[min(720px,calc(100vw-24px))] bg-paper p-0 text-ink backdrop:bg-black/45">
      {open && (
        <div className="p-6 sm:p-8">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 className="text-xl font-bold tracking-tight">{title}</h2>
            <button type="button" aria-label="닫기" onClick={onClose} className="-mr-2 grid size-10 place-items-center"><Icon name="close" /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}

/** 로그인 후 돌아올 위치를 함께 넘긴다. */
export function useLoginTarget() {
  const l = useLocation()
  return { to: '/login', state: { from: l.pathname + l.search } }
}
export const field = 'h-12 w-full border border-line bg-white px-4 text-base outline-none transition-colors focus:border-ink'
