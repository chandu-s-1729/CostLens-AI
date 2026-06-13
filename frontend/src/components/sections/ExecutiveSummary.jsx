/**
 * Section 1 — Executive Summary
 * 4 KPI cards: Total HR Cost, Attributed Meetings, Cost Leakage, High-Risk Meetings
 */
import { DollarSign, Calendar, AlertTriangle, TrendingUp, TrendingDown, Minus } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { useDashboard } from '@/context/DashboardContext'

function KPICard({ icon: Icon, label, value, sub, badge, badgeVariant, progress, progressColor, trend }) {
    return (
        <Card className="relative overflow-hidden group hover:border-[hsl(var(--primary)/0.4)] transition-colors">
            <CardContent className="p-5">
                <div className="flex items-start justify-between mb-3">
                    <div className="p-2 rounded-lg bg-[hsl(var(--accent))]">
                        <Icon className="w-4 h-4 text-[hsl(var(--primary))]" />
                    </div>
                    {badge && <Badge variant={badgeVariant}>{badge}</Badge>}
                </div>

                <div className="mb-1">
                    <div className="text-2xl font-bold text-white tracking-tight">{value}</div>
                </div>
                <div className="text-xs text-[hsl(var(--muted-foreground))] mb-3">{label}</div>

                {sub && (
                    <div className="flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))]">
                        {trend === 'up' && <TrendingUp className="w-3 h-3 text-red-400" />}
                        {trend === 'down' && <TrendingDown className="w-3 h-3 text-emerald-400" />}
                        {trend === 'neutral' && <Minus className="w-3 h-3" />}
                        <span>{sub}</span>
                    </div>
                )}

                {progress != null && (
                    <Progress
                        value={progress}
                        className="mt-3 h-1.5"
                        barClassName={progressColor || 'bg-[hsl(var(--primary))]'}
                    />
                )}
            </CardContent>
            {/* Subtle glow on hover */}
            <div className="absolute inset-0 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity bg-[radial-gradient(circle_at_50%_0%,hsl(var(--primary)/0.06),transparent_70%)]" />
        </Card>
    )
}

function KPICardSkeleton() {
    return (
        <Card>
            <CardContent className="p-5">
                <Skeleton className="w-8 h-8 rounded-lg mb-3" />
                <Skeleton className="h-8 w-28 mb-2" />
                <Skeleton className="h-3 w-20 mb-3" />
                <Skeleton className="h-1.5 w-full" />
            </CardContent>
        </Card>
    )
}

export function ExecutiveSummary() {
    const { totalCost, loading, privacyMode } = useDashboard()

    if (loading) {
        return (
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                {[...Array(4)].map((_, i) => <KPICardSkeleton key={i} />)}
            </div>
        )
    }

    if (!totalCost) return null

    const { summary, leakage, classificationHealth } = totalCost

    // High risk = meetings in review queue (low AI confidence)
    const highRiskCount = classificationHealth?.pendingReviewCount ?? 0
    const leakagePct = leakage?.leakageRatePct ?? 0
    const severity = leakage?.severity ?? 'healthy'

    const severityBadge = {
        healthy: { v: 'success', label: 'Healthy' },
        moderate: { v: 'warning', label: 'Moderate' },
        high: { v: 'orange', label: 'High' },
        critical: { v: 'danger', label: 'Critical' },
    }[severity]

    const isCEO = privacyMode === 'ceo'

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-base font-semibold text-white">Executive Summary</h2>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">
                        {isCEO ? 'Organisation-wide HR meeting cost overview' : 'Project-level cost attribution overview'}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                {/* Total HR Cost */}
                <KPICard
                    icon={DollarSign}
                    label="Total HR Meeting Cost"
                    value={summary.totalCost.display}
                    sub={`${summary.totalMeetingHours}h total meeting time`}
                    trend="neutral"
                    badge="This Period"
                    badgeVariant="default"
                />

                {/* Attributed Meetings */}
                <KPICard
                    icon={Calendar}
                    label="Attributed Meetings"
                    value={`${summary.costedMeetings}/${summary.totalMeetings}`}
                    sub={`${summary.uncostedMeetings} awaiting attribution`}
                    trend={summary.uncostedMeetings > 0 ? 'up' : 'down'}
                    badge={`${Math.round((summary.costedMeetings / summary.totalMeetings) * 100)}% attributed`}
                    badgeVariant={summary.uncostedMeetings === 0 ? 'success' : 'warning'}
                    progress={Math.round((summary.costedMeetings / summary.totalMeetings) * 100)}
                    progressColor="bg-[hsl(var(--primary))]"
                />

                {/* Cost Leakage */}
                <KPICard
                    icon={AlertTriangle}
                    label="Cost Leakage Rate"
                    value={leakage.leakageRateDisplay}
                    sub={`${leakage.totalLeakage.display} unattributed`}
                    trend={leakagePct > 25 ? 'up' : 'down'}
                    badge={severityBadge.label}
                    badgeVariant={severityBadge.v}
                    progress={leakagePct}
                    progressColor={
                        severity === 'critical' ? 'bg-red-500' :
                            severity === 'high' ? 'bg-orange-500' :
                                severity === 'moderate' ? 'bg-amber-500' :
                                    'bg-emerald-500'
                    }
                />

                {/* High Risk Meetings */}
                <KPICard
                    icon={TrendingDown}
                    label="High-Risk Meetings"
                    value={highRiskCount}
                    sub={`Low-confidence AI attribution`}
                    trend={highRiskCount > 0 ? 'up' : 'neutral'}
                    badge={highRiskCount > 0 ? 'Review Needed' : 'Clear'}
                    badgeVariant={highRiskCount > 0 ? 'danger' : 'success'}
                    progress={highRiskCount > 0
                        ? Math.round((highRiskCount / summary.totalMeetings) * 100)
                        : 0}
                    progressColor={highRiskCount > 0 ? 'bg-red-500' : 'bg-emerald-500'}
                />
            </div>

            {/* CEO-only: day-of-week insight */}
            {isCEO && totalCost.costByDayOfWeek?.length > 0 && (
                <div className="grid grid-cols-7 gap-2">
                    {totalCost.costByDayOfWeek.map((d) => {
                        const allDays = totalCost.costByDayOfWeek
                        const maxCost = Math.max(...allDays.map((x) => x.cost.cents))
                        const pct = maxCost > 0 ? (d.cost.cents / maxCost) * 100 : 0
                        return (
                            <Card key={d.dayName} className="text-center py-3 px-2">
                                <div className="text-[10px] text-[hsl(var(--muted-foreground))] mb-2">
                                    {d.dayName.slice(0, 3)}
                                </div>
                                <div className="flex flex-col items-center gap-1.5">
                                    <div className="w-full bg-[hsl(var(--secondary))] rounded-sm overflow-hidden" style={{ height: 40 }}>
                                        <div
                                            className="w-full bg-[hsl(var(--primary)/0.6)] rounded-sm transition-all"
                                            style={{ height: `${pct}%`, marginTop: `${100 - pct}%` }}
                                        />
                                    </div>
                                    <div className="text-[10px] font-medium text-white">{d.cost.display}</div>
                                    <div className="text-[9px] text-[hsl(var(--muted-foreground))]">{d.meetingCount} mtgs</div>
                                </div>
                            </Card>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
