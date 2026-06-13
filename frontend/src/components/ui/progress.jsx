import { cn } from '@/lib/utils'

export function Progress({ value = 0, className, barClassName, ...props }) {
    const clamped = Math.min(100, Math.max(0, value))
    return (
        <div className={cn('relative h-2 w-full overflow-hidden rounded-full bg-[hsl(var(--secondary))]', className)} {...props}>
            <div
                className={cn('h-full rounded-full transition-all duration-500', barClassName || 'bg-[hsl(var(--primary))]')}
                style={{ width: `${clamped}%` }}
            />
        </div>
    )
}
