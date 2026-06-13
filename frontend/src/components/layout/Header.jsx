/**
 * layout/Header.jsx
 *
 * Dashboard top bar.
 * Shows "Demo Mode Active" badge when the app launched with demo data.
 */
import { RefreshCw, Building2, User, Settings2, FlaskConical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useDashboard } from '@/context/DashboardContext'
import { useSetup } from '@/context/SetupContext'
import { cn } from '@/lib/utils'

const SECTION_LABELS = {
    overview: 'Executive Summary',
    projects: 'Project Cost Distribution',
    leakage: 'Cost Leakage Analysis',
    wall: 'Wall of Shame',
    insights: 'AI CFO Insights',
}

const VIEW_LABELS = { ceo: 'CEO View', pm: 'PM View' }

export function Header({ section }) {
    const { privacyMode, setPrivacyMode, loading, refresh, lastRefresh } = useDashboard()
    const { reconfigure, isDemo } = useSetup()

    return (
        <header className="h-14 border-b border-[hsl(var(--border))] bg-[hsl(var(--card)/0.8)] backdrop-blur-sm px-6 flex items-center justify-between shrink-0">

            {/* Left: title + demo badge */}
            <div className="flex items-center gap-3 min-w-0">
                <div className="min-w-0">
                    <h1 className="text-sm font-semibold text-white truncate">
                        {SECTION_LABELS[section] || 'Dashboard'}
                    </h1>
                    {lastRefresh && (
                        <p className="text-[10px] text-[hsl(var(--muted-foreground))]">
                            Last updated {lastRefresh.toLocaleTimeString()}
                        </p>
                    )}
                </div>

                {/* Demo Mode Active badge */}
                {isDemo && (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-violet-500/40 bg-violet-500/10 shrink-0">
                        <FlaskConical className="w-3 h-3 text-violet-400" />
                        <span className="text-[10px] font-semibold text-violet-300 whitespace-nowrap">
                            Demo Mode Active
                        </span>
                    </div>
                )}
            </div>

            {/* Right: controls */}
            <div className="flex items-center gap-2 shrink-0">

                {/* CEO / PM privacy toggle */}
                <div className="flex items-center gap-0.5 p-1 rounded-lg bg-[hsl(var(--secondary))] border border-[hsl(var(--border))]">
                    {['ceo', 'pm'].map((mode) => (
                        <button
                            key={mode}
                            onClick={() => setPrivacyMode(mode)}
                            className={cn(
                                'flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all',
                                privacyMode === mode
                                    ? 'bg-[hsl(var(--primary))] text-white shadow-sm'
                                    : 'text-[hsl(var(--muted-foreground))] hover:text-white',
                            )}
                        >
                            {mode === 'ceo'
                                ? <Building2 className="w-3 h-3" />
                                : <User className="w-3 h-3" />
                            }
                            {VIEW_LABELS[mode]}
                        </button>
                    ))}
                </div>

                {/* Refresh */}
                <Button
                    variant="ghost"
                    onClick={refresh}
                    disabled={loading}
                    className="h-8 w-8 p-0"
                    aria-label="Refresh data"
                >
                    <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
                </Button>

                {/* Reconfigure */}
                <Button
                    variant="outline"
                    onClick={reconfigure}
                    className="h-8 gap-1.5 text-xs"
                    aria-label="Reconfigure data sources"
                >
                    <Settings2 className="w-3.5 h-3.5" />
                    Reconfigure
                </Button>

            </div>
        </header>
    )
}
