import { useState } from 'react'
import { cn } from '../../lib/cn'

function initialsFor(name: string | null | undefined, email: string | null | undefined): string {
  const source = name?.trim() || email?.trim() || ''
  if (!source) return '·'
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return source.slice(0, 2).toUpperCase()
}

export function UserAvatar({
  name,
  email,
  photoURL,
  size = 'md',
  className,
}: {
  name?: string | null
  email?: string | null
  photoURL?: string | null
  size?: 'sm' | 'md'
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const dimensions = size === 'sm' ? 'size-7 text-[10px]' : 'size-8 text-[11px]'

  if (photoURL && !failed) {
    return (
      <img
        src={photoURL}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={cn(dimensions, 'shrink-0 rounded-full border border-line object-cover', className)}
      />
    )
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        dimensions,
        'grid shrink-0 place-items-center rounded-full bg-accent-soft font-semibold text-accent-ink',
        className,
      )}
    >
      {initialsFor(name, email)}
    </span>
  )
}
