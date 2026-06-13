/**
 * AICFOInsights.jsx — AI CFO Insights Dashboard Section
 *
 * Renders the full structured CFO analysis report from GET /cfo-insights.
 *
 * Five sections:
 *   1. Executive Summary     — Board-level paragraph from the AI CFO
 *   2. Cost Overrun Risks    — Per-project budget risk assessment
 *   3. Team Utilization      — How each team spends meeting time
 *   4. Project Cost Trends   — Cost efficiency per project
 *   5. Resource Risks        — Expensive people in wrong meetings
 *   6. Budget Recommendations — Prioritised, dollarised actions
 *
 * Privacy:
 *   CEO view — all sections, all dollar amounts
 *   PM view  — recommendations and trends visible; salary data hidden
 */
import { useState } from 'react'
import {
    Brain, Sparkles, RefreshCw, TrendingUp, TrendingDown,
    Users, BarChart3, AlertTriangle, Lightbulb, DollarSign,
    ChevronDown, ChevronUp, ShieldAlert, Target, Clock,
    ArrowRight, CheckCircle2, CircleDot,
} from 'lucide-react'
import {
    RadarChart, Radar, PolarGrid, PolarAngleAxis,
    ResponsiveContainer, Tooltip as RechartTooltip,
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Cell,
} from 'recharts'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { useDashboard } from '@/context/DashboardContext'
import { cn } from '@/lib/utils'

// ─────────────────────────────────────────────────────────────────────────────
// Design constants
// ─────────────────────────────────────────────────────────────────────────────

const RISK_LEVEL = {
    critical: { badge: 'danger', dot: 'bg-red-500', text: 'text-red-400', border: 'border-red-500/25', bg: 'bg-red-500/6' },
    high: { badge: 'orange', dot: 'bg-orange-500', text: 'text-orange-400', border: 'border-orange-500/25', bg: 'bg-orange-500/6' },
    medium: { badge: 'warning', dot: 'bg-amber-500', text: 'text-amber-400', border: 'border-amber-500/25', bg: 'bg-amber-500/6' },
    low: { badge: 'muted', dot: 'bg-slate-500', text: 'text-slate-400', border: 'border-slate-500/20', bg: 'bg-slate-500/5' },
}

const EFFICIENCY_STYLE = {
    efficient: { color: '#10B981', badge: 'success', label: 'Efficient' },
    acceptable: { color: '#3B82F6', badge: 'default', label: 'Acceptable' },
    inefficient: { color: '#F59E0B', badge: 'warning', label: 'Inefficient' },
    critical: { color: '#EF4444', badge: 'danger', label: 'Critical' },
}

const TREND_ICON = {
    accelerating: <TrendingUp className="w-3.5 h-3.5 text-red-400" />,
    concerning: <TrendingUp className="w-3.5 h-3.5 text-amber-400" />,
    stable: <ArrowRight className="w-3.5 h-3.5 text-slate-400" />,
    declining: <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />,
}

const PATTERN_STYLE = {
    over_utilized: { badge: 'danger', label: 'Over-utilized' },
    high_cost: { badge: 'orange', label: 'High Cost' },
    balanced: { badge: 'success', label: 'Balanced' },
    under_utilized: { badge: 'muted', label: 'Under-utilized' },
}

const PRIORITY_STYLE = {
    immediate: { badge: 'danger', dot: 'bg-red-500', label: 'Immediate' },
    short_term: { badge: 'warning', dot: 'bg-amber-500', label: 'Short-Term' },
    long_term: { badge: 'default', dot: 'bg-blue-500', label: 'Long-Term' },
}

const RISK_TYPE_LABEL = {
    senior_overload: 'Senior Overload',
    wrong_attendees: 'Wrong Attendees',
    duration_risk: 'Duration Risk',
    admin_overhead: 'Admin Overhead',
    overlap_risk: 'Attribution Gap',
}

const TEAM_COLORS = [
    '#3B82F6', '#8B5CF6', '#06B6D4', '#10B981',
    '#F59E0B', '#EF4444', '#EC4899',
]

// ─────────────────────────────────────────────────────────────────────────────
// Reusable sub-components
// ─────────────────────────────────────────────────────────────────────────────

function SectionTitle({ icon: Icon, title, count, iconClass = 'text-[hsl(var(--primary))]' }) {
    return (
        <div className="flex items-center gap-2 mb-4">
            <div className="p-1.5 rounded-lg bg-[hsl(var(--accent))]">
                <Icon className={cn('w-4 h-4', iconClass)} />
            </div>
            <h3 className="text-sm font-semibold text-white">{title}</h3>
            {count != null && (
                <span className="ml-1 text-xs px-1.5 py-0.5 rounded bg-[hsl(var(--secondary))] text-[hsl(var(--muted-foreground))]">
                    {count}
                </span>
            )}
        </div>
    )
}

function Divider() {
    return <div className="border-t border-[hsl(var(--border))] my-6" />
}

function SkeletonSection() {
    return (
        <div className="space-y-3">
            <Skeleton className="h-5 w-40" />
            {[...Array(3)].map((_, i) => (
                <div key={i} className="rounded-xl border border-[hsl(var(--border))] p-4 space-y-2">
                    <div className="flex items-center gap-2"><Skeleton className="h-3 w-16" /><Skeleton className="h-4 w-36" /></div>
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-4/5" />
                </div>
            ))}
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Section 1 — Executive Summary
// ─────────────────────────────────────────────────────────────────────────────

function ExecutiveSummarySection({ summary, context, isCEO }) {
    return (
        <div className="rounded-xl border border-[hsl(var(--primary)/0.25)] bg-[hsl(var(--primary)/0.04)] p-5">
            <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[hsl(var(--primary)/0.15)] flex items-center justify-center shrink-0">
                    <Brain className="w-5 h-5 text-[hsl(var(--primary))]" />
                </div>
                <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-semibold uppercase tracking-widest text-[hsl(var(--primary))]">
                            CFO Executive Summary
                        </span>
                        <Sparkles className="w-3 h-3 text-[hsl(var(--primary))]" />
                    </div>
                    <p className="text-sm text-[hsl(var(--foreground))] leading-relaxed font-light">
                        {summary}
                    </p>
                    {isCEO && context && (
                        <div className="flex flex-wrap gap-4 mt-4 pt-4 border-t border-[hsl(var(--primary)/0.15)]">
                            {[
                                { label: 'Total Spend', value: `$${context.totalCostDollars}` },
                                { label: 'Meetings', value: context.totalMeetings },
                                { label: 'Avg/Meeting', value: `$${context.avgCostPerMeetingDollars}` },
                                { label: 'Total Hours', value: `${context.totalMeetingHours}h` },
                            ].map(k => (
                                <div key={k.label} className="text-center">
                                    <div className="text-sm font-bold text-white tabular-nums">{k.value}</div>
                                    <div className="text-[9px] text-[hsl(var(--muted-foreground))] mt-0.5">{k.label}</div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Section 2 — Cost Overrun Risks
// ─────────────────────────────────────────────────────────────────────────────

function CostOverrunRisk({ risk }) {
    const [expanded, setExpanded] = useState(false)
    const style = RISK_LEVEL[risk.riskLevel] || RISK_LEVEL.medium

    return (
        <div className={cn('rounded-xl border p-4 transition-all', style.border, style.bg)}>
            <div
                className="flex items-start gap-3 cursor-pointer"
                onClick={() => setExpanded(e => !e)}
                role="button"
                tabIndex={0}
                onKeyDown={e => e.key === 'Enter' && setExpanded(x => !x)}
            >
                {/* Risk dot */}
                <div className={cn('w-2 h-2 rounded-full mt-1.5 shrink-0', style.dot)} />

                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant={style.badge} className="text-[9px]">
                                {risk.riskLevel}
                            </Badge>
                            <span className="text-sm font-semibold text-white">{risk.project}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <span className={cn('text-sm font-bold tabular-nums', style.text)}>
                                {risk.currentSpend}
                            </span>
                            {expanded ? <ChevronUp className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]" />
                                : <ChevronDown className="w-3.5 h-3.5 text-[hsl(var(--muted-foreground))]" />}
                        </div>
                    </div>

                    {/* Budget utilisation bar */}
                    {risk.utilizationPct != null && (
                        <div className="mt-2 space-y-1">
                            <div className="flex justify-between text-[9px] text-[hsl(var(--muted-foreground))]">
                                <span>Budget utilisation</span>
                                <span className={style.text}>{risk.utilizationPct.toFixed(1)}% of {risk.budget}</span>
                            </div>
                            <Progress
                                value={Math.min(risk.utilizationPct, 100)}
                                className="h-1.5"
                                barClassName={cn(
                                    'rounded-full',
                                    risk.riskLevel === 'critical' ? 'bg-red-500' :
                                        risk.riskLevel === 'high' ? 'bg-orange-500' :
                                            'bg-amber-500'
                                )}
                            />
                        </div>
                    )}
                </div>
            </div>

            {expanded && (
                <div className="mt-3 pl-5 space-y-2 border-t border-[hsl(var(--border))] pt-3">
                    <p className="text-xs text-[hsl(var(--muted-foreground))] leading-relaxed">{risk.finding}</p>
                    <div className="flex items-start gap-2 p-2.5 rounded-lg bg-[hsl(var(--card))]">
                        <Target className="w-3.5 h-3.5 text-[hsl(var(--primary))] mt-0.5 shrink-0" />
                        <p className="text-xs text-white leading-relaxed">{risk.recommendation}</p>
                    </div>
                </div>
            )}
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Section 3 — Team Utilization
// ─────────────────────────────────────────────────────────────────────────────

function TeamUtilizationSection({ teams }) {
    // Build radar chart data
    const radarData = teams.map(t => {
        const hoursPerPerson = t.meetingHours / Math.max(t.headcount, 1)
        const costNum = Number(t.totalCost.replace(/[$,]/g, ''))
        return {
            team: t.team.length > 10 ? t.team.slice(0, 10) + '…' : t.team,
            fullTeam: t.team,
            hoursPerPerson: parseFloat(hoursPerPerson.toFixed(1)),
            costK: parseFloat((costNum / 1000).toFixed(1)),
        }
    })

    const barData = teams
        .map((t, i) => ({
            name: t.team.length > 10 ? t.team.slice(0, 9) + '…' : t.team,
            value: Number(t.totalCost.replace(/[$,]/g, '')),
            color: TEAM_COLORS[i % TEAM_COLORS.length],
        }))
        .sort((a, b) => b.value - a.value)

    return (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Team cards */}
            <div className="space-y-2.5">
                {teams.map((t, i) => {
                    const patternStyle = PATTERN_STYLE[t.pattern] || PATTERN_STYLE.balanced
                    return (
                        <div
                            key={t.team}
                            className="flex items-start gap-3 p-3 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--secondary))] hover:border-[hsl(var(--primary)/0.25)] transition-colors"
                        >
                            <div
                                className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                                style={{ background: TEAM_COLORS[i % TEAM_COLORS.length] }}
                            />
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2 mb-1">
                                    <div className="flex items-center gap-2">
                                        <span className="text-sm font-medium text-white">{t.team}</span>
                                        <Badge variant={patternStyle.badge} className="text-[9px]">
                                            {patternStyle.label}
                                        </Badge>
                                    </div>
                                    <span className="text-sm font-bold text-white tabular-nums shrink-0">
                                        {t.totalCost}
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-3 text-[10px] text-[hsl(var(--muted-foreground))] mb-2">
                                    <span className="flex items-center gap-1">
                                        <Users className="w-2.5 h-2.5" />{t.headcount} people
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <Clock className="w-2.5 h-2.5" />{t.meetingHours}h meetings
                                    </span>
                                    <span className="font-medium text-white">{t.costPerPerson}/person</span>
                                </div>
                                <p className="text-[11px] text-[hsl(var(--muted-foreground))] leading-relaxed">
                                    {t.utilizationNote}
                                </p>
                            </div>
                        </div>
                    )
                })}
            </div>

            {/* Bar chart */}
            <Card>
                <CardHeader><CardTitle>Team Cost Ranking</CardTitle></CardHeader>
                <CardContent>
                    <ResponsiveContainer width="100%" height={220}>
                        <BarChart data={barData} layout="vertical" barSize={14}>
                            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(216 34% 17%)" />
                            <XAxis
                                type="number"
                                tickFormatter={v => `$${(v / 1000).toFixed(0)}k`}
                                tick={{ fill: 'hsl(215 20% 55%)', fontSize: 9 }}
                                axisLine={false} tickLine={false}
                            />
                            <YAxis
                                type="category" dataKey="name"
                                tick={{ fill: 'hsl(215 20% 55%)', fontSize: 9 }}
                                axisLine={false} tickLine={false} width={72}
                            />
                            <RechartTooltip
                                content={({ active, payload }) => {
                                    if (!active || !payload?.length) return null
                                    return (
                                        <div className="bg-[hsl(var(--card))] border border-[hsl(var(--border))] rounded-xl p-2.5 text-xs shadow-xl">
                                            <p className="font-semibold text-white">{payload[0]?.payload?.name}</p>
                                            <p className="text-[hsl(var(--muted-foreground))]">
                                                Cost: <span className="text-white">${payload[0]?.value?.toLocaleString()}</span>
                                            </p>
                                        </div>
                                    )
                                }}
                                cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                            />
                            <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                                {barData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Section 4 — Project Cost Trends
// ─────────────────────────────────────────────────────────────────────────────

function ProjectCostTrends({ trends }) {
    const sorted = [...trends].sort((a, b) =>
        Number(b.totalCost.replace(/[$,]/g, '')) - Number(a.totalCost.replace(/[$,]/g, ''))
    )

    return (
        <div className="space-y-2.5">
            {sorted.map((t) => {
                const effStyle = EFFICIENCY_STYLE[t.costEfficiency] || EFFICIENCY_STYLE.acceptable
                const TrendIcon = TREND_ICON[t.trend] || TREND_ICON.stable

                return (
                    <div
                        key={t.project}
                        className="flex items-start gap-4 p-4 rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--secondary))] hover:border-[hsl(var(--primary)/0.2)] transition-colors"
                    >
                        {/* Efficiency colour strip */}
                        <div
                            className="w-0.5 self-stretch rounded-full shrink-0"
                            style={{ background: effStyle.color }}
                        />

                        <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-sm font-semibold text-white">{t.project}</span>
                                    <Badge variant={effStyle.badge} className="text-[9px]">
                                        {effStyle.label}
                                    </Badge>
                                    <div className="flex items-center gap-1">
                                        {TrendIcon}
                                        <span className="text-[9px] text-[hsl(var(--muted-foreground))] capitalize">
                                            {t.trend}
                                        </span>
                                    </div>
                                </div>
                                <div className="text-right shrink-0">
                                    <div className="text-sm font-bold text-white tabular-nums">{t.totalCost}</div>
                                    <div className="text-[9px] text-[hsl(var(--muted-foreground))]">
                                        {t.avgCostPerMeeting} avg · {t.meetingCount} meetings
                                    </div>
                                </div>
                            </div>
                            <p className="text-[11px] text-[hsl(var(--muted-foreground))] leading-relaxed">
                                {t.trendNote}
                            </p>
                        </div>
                    </div>
                )
            })}
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Section 5 — Resource Allocation Risks
// ─────────────────────────────────────────────────────────────────────────────

function ResourceAllocationRisks({ risks }) {
    return (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {risks.map((risk, i) => {
                const style = RISK_LEVEL[risk.severity] || RISK_LEVEL.medium
                const typeLabel = RISK_TYPE_LABEL[risk.riskType] || risk.riskType

                return (
                    <div
                        key={i}
                        className={cn('rounded-xl border p-4 space-y-3', style.border, style.bg)}
                    >
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <ShieldAlert className={cn('w-4 h-4 shrink-0', style.text)} />
                                <span className="text-sm font-semibold text-white">{typeLabel}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <Badge variant={style.badge} className="text-[9px]">{risk.severity}</Badge>
                                {risk.dollarImpact && (
                                    <span className="text-[10px] font-bold text-amber-400 tabular-nums">
                                        {risk.dollarImpact}
                                    </span>
                                )}
                            </div>
                        </div>

                        <p className="text-xs text-[hsl(var(--muted-foreground))] leading-relaxed">
                            {risk.finding}
                        </p>

                        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-[hsl(var(--card))] border border-[hsl(var(--border))]">
                            <Lightbulb className="w-3.5 h-3.5 text-[hsl(var(--primary))] shrink-0 mt-0.5" />
                            <p className="text-xs text-white leading-relaxed">{risk.action}</p>
                        </div>
                    </div>
                )
            })}
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Section 6 — Budget Recommendations
// ─────────────────────────────────────────────────────────────────────────────

function BudgetRecommendations({ recommendations }) {
    const grouped = {
        immediate: recommendations.filter(r => r.priority === 'immediate'),
        short_term: recommendations.filter(r => r.priority === 'short_term'),
        long_term: recommendations.filter(r => r.priority === 'long_term'),
    }

    return (
        <div className="space-y-6">
            {Object.entries(grouped).map(([priority, recs]) => {
                if (!recs.length) return null
                const style = PRIORITY_STYLE[priority] || PRIORITY_STYLE.long_term

                return (
                    <div key={priority}>
                        <div className="flex items-center gap-2 mb-3">
                            <div className={cn('w-2 h-2 rounded-full', style.dot)} />
                            <span className="text-xs font-semibold uppercase tracking-widest text-[hsl(var(--muted-foreground))]">
                                {style.label}
                            </span>
                        </div>

                        <div className="space-y-3">
                            {recs.map((rec, i) => (
                                <div
                                    key={i}
                                    className="grid grid-cols-1 xl:grid-cols-12 gap-0 rounded-xl border border-[hsl(var(--border))] overflow-hidden hover:border-[hsl(var(--primary)/0.3)] transition-colors"
                                >
                                    {/* Left: priority stripe */}
                                    <div className={cn(
                                        'xl:col-span-1 flex items-center justify-center py-4 xl:py-0',
                                        priority === 'immediate' ? 'bg-red-500/10' :
                                            priority === 'short_term' ? 'bg-amber-500/10' :
                                                'bg-blue-500/10'
                                    )}>
                                        <span className="text-sm font-black tabular-nums text-[hsl(var(--muted-foreground))]">
                                            {String(i + 1).padStart(2, '0')}
                                        </span>
                                    </div>

                                    {/* Centre: action + rationale */}
                                    <div className="xl:col-span-8 p-4 space-y-2">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <Badge variant={style.badge} className="text-[9px]">{style.label}</Badge>
                                            {rec.targetProject && (
                                                <Badge variant="default" className="text-[9px]">{rec.targetProject}</Badge>
                                            )}
                                        </div>
                                        <p className="text-sm font-semibold text-white">{rec.action}</p>
                                        <p className="text-xs text-[hsl(var(--muted-foreground))] leading-relaxed">
                                            {rec.rationale}
                                        </p>
                                        {rec.kpi && (
                                            <div className="flex items-center gap-1.5 text-[10px] text-[hsl(var(--muted-foreground))]">
                                                <CircleDot className="w-3 h-3 text-[hsl(var(--primary))] shrink-0" />
                                                <span>KPI: {rec.kpi}</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Right: estimated saving */}
                                    <div className="xl:col-span-3 flex flex-col items-center justify-center p-4 border-t xl:border-t-0 xl:border-l border-[hsl(var(--border))] bg-[hsl(var(--secondary))]">
                                        {rec.estimatedSaving ? (
                                            <>
                                                <span className="text-[9px] text-[hsl(var(--muted-foreground))] mb-1">
                                                    Est. Saving
                                                </span>
                                                <span className="text-base font-bold text-emerald-400 tabular-nums text-center">
                                                    {rec.estimatedSaving}
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <CheckCircle2 className="w-4 h-4 text-[hsl(var(--primary))] mb-1" />
                                                <span className="text-[9px] text-[hsl(var(--muted-foreground))] text-center">
                                                    Compliance / Visibility
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )
            })}
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// Navigation tab bar
// ─────────────────────────────────────────────────────────────────────────────

const TABS = [
    { id: 'summary', label: 'Summary', icon: Brain },
    { id: 'overrun', label: 'Overrun Risks', icon: AlertTriangle },
    { id: 'utilization', label: 'Team Usage', icon: Users },
    { id: 'trends', label: 'Cost Trends', icon: BarChart3 },
    { id: 'resources', label: 'Resource Risks', icon: ShieldAlert },
    { id: 'budget', label: 'Recommendations', icon: DollarSign },
]

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────

export function AICFOInsights() {
    const { cfoInsights, loading, refresh, privacyMode } = useDashboard()
    const [activeTab, setActiveTab] = useState('summary')
    const isCEO = privacyMode === 'ceo'

    // ── Loading state ────────────────────────────────────────────────────
    if (loading) {
        return (
            <div className="space-y-5">
                {/* Header skeleton */}
                <div className="flex items-center gap-3">
                    <Skeleton className="w-9 h-9 rounded-xl" />
                    <div className="space-y-1.5">
                        <Skeleton className="h-5 w-44" />
                        <Skeleton className="h-3 w-64" />
                    </div>
                </div>
                {/* Tab bar skeleton */}
                <div className="flex gap-2">
                    {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-8 w-24 rounded-lg" />)}
                </div>
                {/* Content skeleton */}
                <SkeletonSection />
                <SkeletonSection />
            </div>
        )
    }

    // ── No data ──────────────────────────────────────────────────────────
    if (!cfoInsights?.report) {
        return (
            <div className="flex flex-col items-center gap-4 py-20 text-center">
                <div className="w-16 h-16 rounded-2xl bg-[hsl(var(--primary)/0.1)] flex items-center justify-center">
                    <Brain className="w-8 h-8 text-[hsl(var(--primary)/0.5)]" />
                </div>
                <div>
                    <p className="text-sm font-medium text-white">No CFO insights available</p>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] mt-1">
                        Could not load the CFO analysis report. Make sure the backend is running.
                    </p>
                </div>
                <button
                    onClick={refresh}
                    className="flex items-center gap-1.5 text-xs text-[hsl(var(--primary))] hover:underline"
                >
                    <RefreshCw className="w-3 h-3" />
                    Try again
                </button>
            </div>
        )
    }

    const { report, analysisContext } = cfoInsights

    // ── Active tab content ───────────────────────────────────────────────
    const tabContent = {
        summary: (
            <ExecutiveSummarySection
                summary={report.executiveSummary}
                context={analysisContext}
                isCEO={isCEO}
            />
        ),
        overrun: isCEO ? (
            <div className="space-y-3">
                {report.costOverrunRisks.length > 0
                    ? report.costOverrunRisks.map((r, i) => <CostOverrunRisk key={i} risk={r} />)
                    : <p className="text-xs text-[hsl(var(--muted-foreground))]">No overrun risks detected.</p>
                }
            </div>
        ) : <PMPrivacyGate section="Cost Overrun Risks" />,

        utilization: (
            <TeamUtilizationSection teams={report.teamUtilizationPatterns} />
        ),

        trends: (
            <ProjectCostTrends trends={report.projectCostTrends} />
        ),

        resources: isCEO ? (
            <ResourceAllocationRisks risks={report.resourceAllocationRisks} />
        ) : <PMPrivacyGate section="Resource Allocation Risks" />,

        budget: (
            <BudgetRecommendations recommendations={report.budgetRecommendations} />
        ),
    }

    return (
        <div className="space-y-5">
            {/* ── Page header ── */}
            <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[hsl(var(--primary)/0.15)] flex items-center justify-center">
                        <Brain className="w-5 h-5 text-[hsl(var(--primary))]" />
                    </div>
                    <div>
                        <h2 className="text-base font-semibold text-white flex items-center gap-2">
                            AI CFO Insights
                            <Sparkles className="w-3.5 h-3.5 text-[hsl(var(--primary))]" />
                        </h2>
                        <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">
                            Powered by Gemini 2.5 Flash · analysing {analysisContext?.totalMeetings} meetings ·&nbsp;
                            <span className="text-[hsl(var(--primary))]">{isCEO ? 'CEO View' : 'PM View'}</span>
                        </p>
                    </div>
                </div>

                <button
                    onClick={refresh}
                    disabled={loading}
                    className="flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))] hover:text-white transition-colors disabled:opacity-50 border border-[hsl(var(--border))] rounded-lg px-3 py-1.5 hover:border-[hsl(var(--primary)/0.4)]"
                >
                    <RefreshCw className={cn('w-3 h-3', loading && 'animate-spin')} />
                    Regenerate
                </button>
            </div>

            {/* ── Tab bar ── */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[hsl(var(--secondary))] border border-[hsl(var(--border))] overflow-x-auto">
                {TABS.map(({ id, label, icon: Icon }) => (
                    <button
                        key={id}
                        onClick={() => setActiveTab(id)}
                        className={cn(
                            'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap',
                            activeTab === id
                                ? 'bg-[hsl(var(--card))] text-white shadow-sm border border-[hsl(var(--border))]'
                                : 'text-[hsl(var(--muted-foreground))] hover:text-white hover:bg-[hsl(var(--accent))]'
                        )}
                    >
                        <Icon className="w-3 h-3 shrink-0" />
                        {label}
                        {id === 'budget' && report.budgetRecommendations.length > 0 && (
                            <span className="ml-0.5 text-[9px] bg-[hsl(var(--primary)/0.2)] text-[hsl(var(--primary))] rounded px-1">
                                {report.budgetRecommendations.length}
                            </span>
                        )}
                        {id === 'overrun' && report.costOverrunRisks.length > 0 && (
                            <span className="ml-0.5 text-[9px] bg-red-500/15 text-red-400 rounded px-1">
                                {report.costOverrunRisks.length}
                            </span>
                        )}
                    </button>
                ))}
            </div>

            {/* ── Active tab content ── */}
            <div className="min-h-[320px]">
                {tabContent[activeTab]}
            </div>

            {/* ── Footer ── */}
            <div className="flex items-center justify-between pt-4 border-t border-[hsl(var(--border))]">
                <div className="flex items-center gap-2">
                    <Sparkles className="w-3 h-3 text-[hsl(var(--primary))]" />
                    <span className="text-[10px] text-[hsl(var(--muted-foreground))]">
                        Analysis by <span className="text-white">Gemini 2.5 Flash</span> ·{' '}
                        <a
                            href="https://deepmind.google/technologies/gemini/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[hsl(var(--primary))] hover:underline"
                        >
                            Google DeepMind
                        </a>
                    </span>
                </div>
                <span className="text-[10px] text-[hsl(var(--muted-foreground))]">
                    {report.costOverrunRisks.length} risks ·{' '}
                    {report.resourceAllocationRisks.length} allocation risks ·{' '}
                    {report.budgetRecommendations.length} recommendations
                </span>
            </div>
        </div>
    )
}

// ─────────────────────────────────────────────────────────────────────────────
// PM Privacy Gate — shown when PM view tries to access CEO-only sections
// ─────────────────────────────────────────────────────────────────────────────

function PMPrivacyGate({ section }) {
    return (
        <div className="flex flex-col items-center gap-4 py-16 text-center rounded-xl border border-amber-500/20 bg-amber-500/5">
            <div className="w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center">
                <ShieldAlert className="w-6 h-6 text-amber-400" />
            </div>
            <div>
                <p className="text-sm font-semibold text-amber-400">{section} — Restricted</p>
                <p className="text-xs text-amber-400/70 mt-1 max-w-xs leading-relaxed">
                    This section contains salary-rate data and individual financial exposure.
                    Switch to <span className="font-semibold text-amber-400">CEO View</span> to access it.
                </p>
            </div>
        </div>
    )
}
