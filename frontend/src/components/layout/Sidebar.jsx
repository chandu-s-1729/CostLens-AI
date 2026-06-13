import { BarChart3, Brain, DollarSign, LayoutDashboard, AlertTriangle } from 'lucide-react'
import { cn } from '@/lib/utils'

const NAV = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'projects', label: 'Projects', icon: BarChart3 },
    { id: 'leakage', label: 'Cost Leakage', icon: AlertTriangle },
    { id: 'wall', label: 'Wall of Shame', icon: DollarSign },
    { id: 'insights', label: 'AI CFO', icon: Brain },
]

export function Sidebar({ active, onChange }) {
    return (
        <aside className="flex flex-col w-56 min-h-screen bg-[hsl(var(--card))] border-r border-[hsl(var(--border))] py-6 shrink-0">
            {/* Logo */}
            <div className="px-5 mb-8">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[hsl(var(--primary))] flex items-center justify-center shrink-0">
                        <Brain className="w-4 h-4 text-white" />
                    </div>
                    <div>
                        <div className="text-sm font-bold text-white leading-none">CostLens</div>
                        <div className="text-[10px] text-[hsl(var(--muted-foreground))] mt-0.5">AI</div>
                    </div>
                </div>
            </div>

            {/* Nav */}
            <nav className="flex-1 px-3 space-y-0.5">
                {NAV.map(({ id, label, icon: Icon }) => (
                    <button
                        key={id}
                        onClick={() => onChange(id)}
                        className={cn(
                            'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-150 text-left',
                            active === id
                                ? 'bg-[hsl(var(--primary)/0.15)] text-[hsl(var(--primary))] font-medium'
                                : 'text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--accent))]'
                        )}
                    >
                        <Icon className="w-4 h-4 shrink-0" />
                        {label}
                    </button>
                ))}
            </nav>

            {/* Footer */}
            <div className="px-5 pt-4 border-t border-[hsl(var(--border))]">
                <div className="text-[10px] text-[hsl(var(--muted-foreground))]">
                    Powered by Gemini 2.5 Flash
                </div>
            </div>
        </aside>
    )
}
