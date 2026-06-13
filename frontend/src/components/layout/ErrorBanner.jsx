import { AlertTriangle, X, RefreshCw } from 'lucide-react'
import { useDashboard } from '@/context/DashboardContext'

export function ErrorBanner() {
    const { error, refresh, loading } = useDashboard()
    if (!error) return null

    return (
        <div className="mx-6 mt-4 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3">
            <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-red-400">Failed to load dashboard data</p>
                <p className="text-[11px] text-red-400/70 mt-0.5 truncate">{error}</p>
                <p className="text-[11px] text-red-400/50 mt-1">
                    Make sure the backend is running on <span className="font-mono">http://localhost:3001</span>
                </p>
            </div>
            <button
                onClick={refresh}
                disabled={loading}
                className="flex items-center gap-1.5 text-xs text-red-400 hover:text-red-300 transition-colors shrink-0 disabled:opacity-50"
            >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Retry
            </button>
        </div>
    )
}
