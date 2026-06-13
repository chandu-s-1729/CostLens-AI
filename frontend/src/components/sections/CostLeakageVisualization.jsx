/**
 * Section 3 — Cost Leakage Visualization
 *
 * Displays cost leakage broken down by four sources:
 *   1. Unclassified meetings
 *   2. Pending human review
 *   3. Administrative overhead
 *   4. Unknown attendees
 *
 * Includes a severity gauge, source bars, action recommendations, and
 * an interpretation card.
 */
import { TriangleAlert, CheckCircle2, ArrowRight, Flame, Info } from 'lucide-react'
import {
    BarChart, Bar, XAxis, YAxis, Tooltip,
    ResponsiveContainer, CartesianGrid, Cell,
} from 'recharts'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { useDashboard } from '@/context/DashboardContext'

// ── Severity configuration ────────────────────────────────────────────────
const SEVERITY = {
    healthy: { barColor: '#10B981', textClass: 'text-emerald-400', badge: 'success', label: 'Healthy' },
    moderate: { barColor: '#F59E0B', textClass: 'text-amber-400', badge: 'warning', label: 'Moderate' },
    high: { barColor: '#F97316', textClass: 'text-orange-400', badge: 'orange', label: 'High' },
    critical: { barColor: '#EF4444', textClass: 'text-red-400', badge: 'danger', label: 'Critical' },
}

// ── Source definitions ────────────────────────────────────────────────────
const SOURCES = [
    { key: 'unclassified', color: '#EF4444', label: 'Unclassified Meetings', icon: '⬜' },
    { key: 'pendingReview', color: '#F59E0B', label: 'Pending Human Review', icon: '🕐' },
    { key: 'adminOverhead', color: '#8B5CF6', label: 'Administrative Overhead', icon: '📋' },
    { key: 'unknownAttendees', color: '#6366F1', label: 'Unknown Attendees', icon: '👤' },
]

const PRIORITY_BADGE = { high: 'danger', medium: 'warning', low: 'muted' }

// ── Sub-components ────────────────────────────────────────────────────────

function SeverityGauge({ pct, severity }) {
    const cfg = SEVERITY[severity] || SEVERITY.moderate
    // Gauge is a simple arc represented as a styled progress bar + bold number
    return (
        <div className="flex flex-col items-center py-6">
            <div className={`text-5xl font-black tabular-nums ${cfg.textClass} mb-1`}>
                {pct.toFixed(1)}%
            </div>
            <div className="text-xs text-[hsl(var(--muted-foreground))] mb-4">of total HR spend is leaking</div>
            <div className="w-full max-w-xs">
                <Progress
                    value={Math.min(pct, 100)}
                    className="h-3 rounded-full"
                    barClassName={`rounded-full ${severity === 'critical' ? 'bg-red-500' :
                            severity === 'high' ? 'bg-orange-500' :
                                severity === 'moderate' ? 'bg-amber-500' :
                                    'bg-emerald-500'
                        }`}
                />
            </div>
            <div className="flex items-center gap-4 mt-4 text-[11px] text-[hsl(var(--muted-foreground))]">
                <span className="text-emerald-400">0%</span>
                <span className="text-amber-400">25%</span>
                <span className="text-orange-400">40%</span>
                <span className="text-red-400">100%</span>
            </div>
        </div>
    )
}

function LeakageSourceBar({ source, costCents, count, totalCents }) {
    const pct = totalCents > 0 ? (costCents / totalCents) * 100 : 0
    const costDollars = (costCents / 100).toLocaleString('en-US', {
        style: 'currency', currency: 'USD', minimumFractionDigits: 0,
    })
    return (
        <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full shrink-0" style={{ background: source.color }} />
                    <span className="text-[hsl(var(--muted-foreground))]">{source.label}</span>
                    {count != null && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[hsl(var(--secondary))] text-[hsl(var(--muted-foreground))]">
                            {count}
                        </span>
                    )}
                </div>
                <span className="font-semibold text-white tabular-nums">
                    {costCents != null ? costDollars : '—'}
                </span>
            </div>
            {costCents != null && (
                <Progress
                    value={pct}
                    className="h-1.5"
                    barClassName="rounded-full"
                    style={{ '--tw-bar-color': source.color }}
                />
            )}
        </div>
    )
}

function RecommendationCard({ rec, index }) {
    const badgeVariant = PRIORITY_BADGE[rec.priority] || 'muted'
    return (
        <div className="group flex gap-3 p-3 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--secondary))] hover:border-[hsl(var(--primary)/0.3)] transition-colors">
            <div className="flex-shrink-0 w-5 h-5 rounded-full bg-[hsl(var(--accent))] flex items-center justify-center mt-0.5">
                <span className="text-[10px] font-bold text-[hsl(var(--muted-foreground))]">{index + 1}</span>
            </div>
            <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{rec.action}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                        {rec.impact && (
                            <span className="text-[10px] font-bold text-amber-400">{rec.impact.display}</span>
                        )}
                        <Badge variant={badgeVariant} className="text-[9px]">{rec.priority}</Badge>
                    </div>
                </div>
                <p className="text-[11px] text-[hsl(var(--muted-foreground))] leading-relaxed">{rec.detail}</p>
            </div>
        </div>
    )
}

// ── Custom Tooltip for bar chart ──────────────────────────────────────────
function ChartTooltip({ active, payload, label }) {
    if (!active || !payload?.length) return null
    return (
        <div className="rounded-xl bg-[hsl(var(--card))] border border-[hsl(var(--border))] p-3 shadow-2xl text-xs space-y-1">
            <div className="font-semibold text-white mb-1">{label}</div>
            {payload.map(p => (
                <div key={p.name} className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-sm" style={{ background: p.fill }} />
                    <span className="text-[hsl(var(--muted-foreground))]">{p.name}:</span>
                    <span className="text-white font-medium">
                        ${(p.value / 100).toLocaleString('en-US', { minimumFractionDigits: 0 })}
                    </span>
                </div>
            ))}
        </div>
    )
}

// ── Main Component ────────────────────────────────────────────────────────
export function CostLeakageVisualization() {
    const { leakage, loading } = useDashboard()

    if (loading) {
        return (
            <div className="space-y-4">
                <Skeleton className="h-7 w-64" />
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                    <Card className="xl:col-span-2"><CardContent className="p-6 space-y-4">
                        <Skeleton className="h-40 w-full" />
                        <Skeleton className="h-4 w-full" />
                        <Skeleton className="h-4 w-4/5" />
                        <Skeleton className="h-4 w-3/5" />
                    </CardContent></Card>
                    <Card><CardContent className="p-6 space-y-3">
                        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
                    </CardContent></Card>
                </div>
            </div>
        )
    }

    if (!leakage) return null

    const { summary, sources, recommendations } = leakage
    const sev = SEVERITY[summary.severity] || SEVERITY.moderate

    // Prepare bar chart data showing accounted vs leaked cost
    const barData = [
        { name: 'Accounted', value: summary.accountedCost.cents, fill: '#3B82F6' },
        { name: 'Unclassified', value: sources.unclassified.cost.cents, fill: '#EF4444' },
        { name: 'Pending Review', value: sources.pendingReview.cost.cents, fill: '#F59E0B' },
        { name: 'Admin Overhead', value: sources.adminOverhead.cost.cents, fill: '#8B5CF6' },
    ].filter(d => d.value > 0)

    const totalForBars = summary.totalHRCost.cents

    return (
        <div className="space-y-5">
            {/* Section header */}
            <div className="flex items-start justify-between">
                <div>
                    <h2 className="text-base font-semibold text-white">Cost Leakage Analysis</h2>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">
                        HR spend that cannot be attributed to productive project work
                    </p>
                </div>
                <Badge variant={sev.badge} className="mt-0.5">
                    <Flame className="w-2.5 h-2.5 mr-1" />
                    {sev.label} Risk
                </Badge>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">

                {/* ── Left: Main visualisation panel (2/3 width) ── */}
                <div className="xl:col-span-2 space-y-4">

                    {/* KPI row */}
                    <div className="grid grid-cols-3 gap-3">
                        {[
                            { label: 'Accounted Cost', value: summary.accountedCost.display, color: 'text-[hsl(var(--primary))]' },
                            { label: 'Total Leakage', value: summary.totalLeakage.display, color: sev.textClass },
                            { label: 'Total HR Spend', value: summary.totalHRCost.display, color: 'text-white' },
                        ].map(k => (
                            <Card key={k.label} className="text-center py-4 px-3">
                                <div className={`text-xl font-bold tabular-nums ${k.color}`}>{k.value}</div>
                                <div className="text-[10px] text-[hsl(var(--muted-foreground))] mt-1">{k.label}</div>
                            </Card>
                        ))}
                    </div>

                    {/* Severity gauge card */}
                    <Card>
                        <CardHeader><CardTitle>Leakage Rate</CardTitle></CardHeader>
                        <CardContent className="pt-0">
                            <SeverityGauge pct={summary.leakageRatePct} severity={summary.severity} />
                        </CardContent>
                    </Card>

                    {/* Source breakdown */}
                    <Card>
                        <CardHeader><CardTitle>Leakage by Source</CardTitle></CardHeader>
                        <CardContent className="space-y-4">
                            {/* Bar chart */}
                            <ResponsiveContainer width="100%" height={140}>
                                <BarChart data={barData} layout="vertical" barSize={14}>
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(216 34% 17%)" />
                                    <XAxis
                                        type="number"
                                        tickFormatter={v => `$${(v / 100).toLocaleString('en-US', { notation: 'compact' })}`}
                                        tick={{ fill: 'hsl(215 20% 55%)', fontSize: 10 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        type="category"
                                        dataKey="name"
                                        tick={{ fill: 'hsl(215 20% 55%)', fontSize: 10 }}
                                        axisLine={false}
                                        tickLine={false}
                                        width={90}
                                    />
                                    <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                                    <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                                        {barData.map((entry) => (
                                            <Cell key={entry.name} fill={entry.fill} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>

                            {/* Source rows */}
                            <div className="space-y-3 pt-2 border-t border-[hsl(var(--border))]">
                                {SOURCES.map(src => {
                                    const srcData = sources[src.key]
                                    if (!srcData) return null
                                    const costCents = srcData.cost?.cents ?? null
                                    const count = srcData.count ?? srcData.affectedCount ?? null
                                    return (
                                        <LeakageSourceBar
                                            key={src.key}
                                            source={src}
                                            costCents={costCents}
                                            count={count}
                                            totalCents={totalForBars}
                                        />
                                    )
                                })}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Interpretation */}
                    {summary.interpretation && (
                        <div className="flex gap-3 p-4 rounded-xl border border-[hsl(var(--primary)/0.2)] bg-[hsl(var(--primary)/0.05)]">
                            <Info className="w-4 h-4 text-[hsl(var(--primary))] mt-0.5 shrink-0" />
                            <p className="text-xs text-[hsl(var(--muted-foreground))] leading-relaxed">
                                {summary.interpretation}
                            </p>
                        </div>
                    )}
                </div>

                {/* ── Right: Recommendations panel (1/3 width) ── */}
                <div className="space-y-4">
                    <Card>
                        <CardHeader><CardTitle>Action Items</CardTitle></CardHeader>
                        <CardContent className="space-y-3">
                            {recommendations?.length > 0 ? (
                                recommendations.map((rec, i) => (
                                    <RecommendationCard key={i} rec={rec} index={i} />
                                ))
                            ) : (
                                <div className="flex flex-col items-center gap-3 py-10 text-center">
                                    <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center">
                                        <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-medium text-white">All clear</p>
                                        <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                                            No critical leakage actions required
                                        </p>
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Unknown attendees note */}
                    {sources.unknownAttendees?.affectedCount > 0 && (
                        <Card className="border-amber-500/20 bg-amber-500/5">
                            <CardContent className="p-4">
                                <div className="flex items-start gap-2">
                                    <TriangleAlert className="w-4 h-4 text-amber-400 mt-0.5 shrink-0" />
                                    <div>
                                        <p className="text-xs font-semibold text-amber-400">Salary Data Gap</p>
                                        <p className="text-[11px] text-amber-400/70 mt-1 leading-relaxed">
                                            {sources.unknownAttendees.affectedCount} meeting(s) have
                                            attendees with no salary record. Upload complete salary
                                            data to eliminate this gap.
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </div>
    )
}
