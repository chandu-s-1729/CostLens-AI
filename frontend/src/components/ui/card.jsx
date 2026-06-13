import { cn } from '@/lib/utils'

export function Card({ className, ...props }) {
    return (
        <div
            className={cn('rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] text-[hsl(var(--card-foreground))]', className)}
            {...props}
        />
    )
}
export function CardHeader({ className, ...props }) {
    return <div className={cn('flex flex-col space-y-1.5 p-5', className)} {...props} />
}
export function CardTitle({ className, ...props }) {
    return <h3 className={cn('font-semibold leading-none tracking-tight text-sm text-[hsl(var(--muted-foreground))] uppercase', className)} {...props} />
}
export function CardContent({ className, ...props }) {
    return <div className={cn('p-5 pt-0', className)} {...props} />
}
