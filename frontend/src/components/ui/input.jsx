import { cn } from '@/lib/utils'
import { forwardRef } from 'react'

export const Input = forwardRef(function Input({ className, error, ...props }, ref) {
    return (
        <input
            ref={ref}
            className={cn(
                'w-full rounded-lg border bg-[hsl(var(--secondary))] px-3 py-2 text-sm text-white',
                'placeholder:text-[hsl(var(--muted-foreground))]',
                'focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))] focus:ring-offset-0',
                'transition-colors duration-150',
                error
                    ? 'border-red-500/60 focus:ring-red-500/40'
                    : 'border-[hsl(var(--border))] hover:border-[hsl(var(--muted-foreground))]',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                className
            )}
            {...props}
        />
    )
})
