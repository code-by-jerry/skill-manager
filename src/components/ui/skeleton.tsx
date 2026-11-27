import type { ComponentProps } from 'react'
import { cn } from '../../lib/cn'

export function Skeleton({ className, ...rest }: ComponentProps<'div'>) {
  return <div className={cn('animate-pulse rounded-lg bg-soft', className)} aria-hidden="true" {...rest} />
}
