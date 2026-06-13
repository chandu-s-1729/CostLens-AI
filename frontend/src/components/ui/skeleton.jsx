import { cn } from '@/lib/utils'

export function Skeleton({ className, ...props }) {
    return (
        <div
            className={cn('animate-pulse rounded-md bg-[hsl(var(--secondary))]', className)}
            {...props}
        />
    )
}
