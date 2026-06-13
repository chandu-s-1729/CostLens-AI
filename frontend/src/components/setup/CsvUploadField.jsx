/**
 * CsvUploadField.jsx
 *
 * Reusable CSV file upload component.
 *
 * States:
 *   idle     — drop zone with dashed border
 *   parsing  — spinner while reading file
 *   success  — green check, filename, record count, remove button
 *   error    — red border, error message, retry allowed
 *
 * Supports drag-and-drop and click-to-browse.
 * Accepts only .csv files (enforced in the hook; UI also filters via accept attr).
 */
import { useRef, useState, useCallback } from 'react'
import {
    Upload, X, CheckCircle2, AlertCircle, FileText,
    Loader2, ChevronDown, ChevronUp, RefreshCw,
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ── Status strip ──────────────────────────────────────────────────────────────
function StatusIcon({ status }) {
    if (status === 'parsing') return <Loader2 className="w-5 h-5 text-[hsl(var(--primary))] animate-spin" />
    if (status === 'success') return <CheckCircle2 className="w-5 h-5 text-emerald-400" />
    if (status === 'error') return <AlertCircle className="w-5 h-5 text-red-400" />
    return <FileText className="w-5 h-5 text-[hsl(var(--muted-foreground))]" />
}

// ── Column schema preview ──────────────────────────────────────────────────────
function SchemaHint({ columns, example }) {
    const [open, setOpen] = useState(false)
    return (
        <div className="mt-3">
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className="flex items-center gap-1 text-[10px] text-[hsl(var(--muted-foreground))] hover:text-white transition-colors"
            >
                {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                Expected columns &amp; example
            </button>
            {open && (
                <div className="mt-2 rounded-lg border border-[hsl(var(--border))] bg-[hsl(var(--background))] p-3 space-y-2">
                    <div className="flex flex-wrap gap-1">
                        {columns.map(c => (
                            <code
                                key={c}
                                className="text-[9px] px-1.5 py-0.5 rounded bg-[hsl(var(--accent))] text-[hsl(var(--primary))] font-mono"
                            >
                                {c}
                            </code>
                        ))}
                    </div>
                    <pre className="text-[9px] text-[hsl(var(--muted-foreground))] font-mono whitespace-pre-wrap leading-relaxed">
                        {example}
                    </pre>
                </div>
            )}
        </div>
    )
}

// ── Row error list (collapsed by default) ─────────────────────────────────────
function RowErrors({ errors }) {
    const [open, setOpen] = useState(false)
    if (!errors.length) return null
    return (
        <div className="mt-2">
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className="flex items-center gap-1 text-[10px] text-amber-400 hover:text-amber-300 transition-colors"
            >
                {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                {errors.length} row warning{errors.length !== 1 ? 's' : ''} (rows skipped)
            </button>
            {open && (
                <ul className="mt-1.5 space-y-0.5 max-h-24 overflow-y-auto">
                    {errors.map((e, i) => (
                        <li key={i} className="text-[10px] text-amber-400/80 font-mono">{e}</li>
                    ))}
                </ul>
            )}
        </div>
    )
}

// ── Main component ─────────────────────────────────────────────────────────────
export function CsvUploadField({
    label,
    required = true,
    icon: Icon,
    columns,
    example,
    recordLabel,
    upload,        // state object from useDataSources
    onUpload,      // (File) => void
    onRemove,      // () => void
}) {
    const inputRef = useRef(null)
    const [dragOver, setDragOver] = useState(false)

    const handleFile = useCallback((file) => {
        if (!file) return
        onUpload(file)
    }, [onUpload])

    const handleDrop = useCallback((e) => {
        e.preventDefault()
        setDragOver(false)
        const file = e.dataTransfer.files[0]
        if (file) handleFile(file)
    }, [handleFile])

    const handleDragOver = useCallback((e) => { e.preventDefault(); setDragOver(true) }, [])
    const handleDragLeave = useCallback(() => setDragOver(false), [])
    const handleChange = useCallback((e) => { handleFile(e.target.files[0]); e.target.value = '' }, [handleFile])

    const isSuccess = upload.status === 'success'
    const isError = upload.status === 'error'
    const isParsing = upload.status === 'parsing'
    const isIdle = upload.status === 'idle'

    return (
        <div className="space-y-2">
            {/* Label */}
            <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm font-medium text-white">
                    {Icon && <Icon className="w-4 h-4 text-[hsl(var(--primary))]" />}
                    {label}
                    {required && <span className="text-red-400 text-xs">*</span>}
                </label>
                {isSuccess && (
                    <span className="text-[10px] text-emerald-400 font-medium">
                        {upload.records.length} {recordLabel} loaded
                    </span>
                )}
            </div>

            {/* Drop zone / Success view */}
            {isSuccess ? (
                // ── Success state ──────────────────────────────────────────────────
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-emerald-500/30 bg-emerald-500/5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-white truncate">{upload.fileName}</p>
                        <p className="text-xs text-emerald-400 mt-0.5">
                            {upload.records.length} valid {recordLabel} parsed
                            {upload.rowErrors.length > 0 && (
                                <span className="text-amber-400 ml-1">
                                    · {upload.rowErrors.length} skipped
                                </span>
                            )}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onRemove}
                        className="shrink-0 p-1.5 rounded-lg text-[hsl(var(--muted-foreground))] hover:text-red-400 hover:bg-red-500/10 transition-all"
                        aria-label={`Remove ${label}`}
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            ) : (
                // ── Drop zone (idle, parsing, error) ────────────────────────────────
                <div
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onClick={() => !isParsing && inputRef.current?.click()}
                    className={cn(
                        'relative flex flex-col items-center justify-center gap-2 px-6 py-8 rounded-xl border-2 border-dashed cursor-pointer transition-all duration-200',
                        dragOver
                            ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.06)] scale-[1.01]'
                            : isError
                                ? 'border-red-500/40 bg-red-500/4 hover:border-red-500/60'
                                : 'border-[hsl(var(--border))] bg-[hsl(var(--secondary))] hover:border-[hsl(var(--primary)/0.5)] hover:bg-[hsl(var(--accent))]',
                        isParsing && 'cursor-wait pointer-events-none'
                    )}
                    role="button"
                    tabIndex={0}
                    onKeyDown={e => e.key === 'Enter' && !isParsing && inputRef.current?.click()}
                    aria-label={`Upload ${label}`}
                >
                    <StatusIcon status={upload.status} />

                    {isParsing ? (
                        <p className="text-sm text-[hsl(var(--muted-foreground))]">Parsing file…</p>
                    ) : isError ? (
                        <div className="text-center">
                            <p className="text-sm font-medium text-red-400">
                                {upload.headerError || upload.fileError || 'Upload failed'}
                            </p>
                            <p className="text-xs text-red-400/70 mt-1 flex items-center gap-1 justify-center">
                                <RefreshCw className="w-3 h-3" />
                                Click to try a different file
                            </p>
                        </div>
                    ) : (
                        <div className="text-center">
                            <p className="text-sm text-white font-medium">
                                Drop your CSV here
                            </p>
                            <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">
                                or <span className="text-[hsl(var(--primary))]">browse</span> to upload · .csv only
                            </p>
                        </div>
                    )}

                    <input
                        ref={inputRef}
                        type="file"
                        accept=".csv,text/csv"
                        className="hidden"
                        onChange={handleChange}
                        tabIndex={-1}
                    />
                </div>
            )}

            {/* Row-level warnings (visible in success state too) */}
            {upload.rowErrors.length > 0 && <RowErrors errors={upload.rowErrors} />}

            {/* Schema hint (only shown when idle or error) */}
            {(isIdle || isError) && (
                <SchemaHint columns={columns} example={example} />
            )}
        </div>
    )
}
