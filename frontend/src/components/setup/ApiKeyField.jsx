/**
 * ApiKeyField.jsx
 *
 * Password field for the Gemini API key.
 *   - Show/hide toggle with Eye/EyeOff icon
 *   - Controlled via useDataSources
 *   - Error shown only after user has interacted (touched)
 *   - Key stored only in React state — never written to localStorage or sent to backend
 */
import { useState } from 'react'
import { Eye, EyeOff, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export function ApiKeyField({ value, error, onChange, onBlur }) {
    const [show, setShow] = useState(false)

    const isValid = value.trim().length >= 20
    const hasValue = value.trim().length > 0

    return (
        <div className="space-y-2">
            {/* Label row */}
            <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm font-medium text-white">
                    <KeyRound className="w-4 h-4 text-[hsl(var(--primary))]" />
                    Gemini API Key
                    <span className="text-red-400 text-xs">*</span>
                </label>
                {isValid && (
                    <span className="flex items-center gap-1 text-[10px] text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" /> Valid
                    </span>
                )}
            </div>

            {/* Input row */}
            <div className="relative">
                <Input
                    type={show ? 'text' : 'password'}
                    value={value}
                    onChange={e => onChange(e.target.value)}
                    onBlur={onBlur}
                    placeholder="AIzaSy..."
                    error={!!error}
                    autoComplete="off"
                    spellCheck={false}
                    className="pr-10 font-mono text-xs tracking-wider"
                />
                <button
                    type="button"
                    onClick={() => setShow(s => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))] hover:text-white transition-colors"
                    aria-label={show ? 'Hide API key' : 'Show API key'}
                    tabIndex={-1}
                >
                    {show
                        ? <EyeOff className="w-4 h-4" />
                        : <Eye className="w-4 h-4" />
                    }
                </button>
            </div>

            {/* Error / hint */}
            {error ? (
                <p className="flex items-center gap-1.5 text-xs text-red-400">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    {error}
                </p>
            ) : (
                <p className="text-[10px] text-[hsl(var(--muted-foreground))]">
                    Your key is stored only in browser memory and never sent to our servers.
                    Get yours at{' '}
                    <a
                        href="https://aistudio.google.com/app/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[hsl(var(--primary))] hover:underline"
                    >
                        aistudio.google.com
                    </a>
                    .
                </p>
            )}
        </div>
    )
}
