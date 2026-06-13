/**
 * Section 4 — Wall of Shame
 *
 * Most expensive meetings ranked by HR cost.
 * CEO view: shows full detail including per-attendee breakdown on expand.
 * PM view: shows meeting title, cost, and project — no individual rate data.
 */
import { useState } from 'react'
import {
    Trophy, Clock, Users, ChevronDown, ChevronUp,
    DollarSign, BarChart2, Calendar,
} from 'lucide-react'
import {
    BarChart, Bar, XAxis, YAxis, Tooltip,
    ResponsiveContainer, CartesianGrid, Cell,
} from 'recharts'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { useDashboard } from '@/context/DashboardContext'
import { cn } from '@/lib/utils'

// ── Constants ─────────────────────────────────────────────────────────────
const RANK_STYLES = [
    { ring: 'border-amber-400/40', rankClass: 'text-amber-400', bg: 'bg-amber-500/8' },
    { ring: 'border-slate-400/40', rankClass: 'text-slate-300', bg: 'bg-slate-500/8' },
    { ring: 'border-amber-700/40', rankClass: 'text-amber-700', bg: 'bg-amber-700/8' },
]
const DEFAULT_STYLE = { ring: 'border-[hsl(var(--border))]', rankClass: 'text-[hsl(var(--muted-foreground))]', bg: '' }

const TROPHY_COLORS = ['text-amber-400', 'text-slate-300', 'text-amber-700']

// ── Sub-components ────────────────────────────────────────────────────────
function AttendeeBreakdownRow({ att }) {
    const rate = att.hourlyRate?.display ?? att.loadedHourlyRateCents
        ? `$${(att.loadedHourlyRateCents / 100).toFixed(0)}/hr`
        : '—'
    const contribution = att.contribution?.display ?? att.contributionCents
        ? `$${(att.contributionCents / 100).toFixed(2)}`
        : '—'
    return (
        <div className="flex items-center justify-between text-[11px] py-1">
            <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-[hsl(var(--accent))] flex items-center justify-center text-[8px] font-bold text-[hsl(var(--muted-foreground))]">
                    {(att.role || 'U')[0]}
                </div>
                <span className="text-[hsl(var(--muted-foreground))]">{att.role || 'Unknown'}</span>
                {att.team && <span className="text-[9px] text-[hsl(var(--muted-foreground)/0.6)]">· {att.team}</span>}
            </div>
            <div className="flex items-center gap-3 tabular-nums">
                <span className="text-[hsl(var(--muted-foreground))]">{rate}</span>
                <span className="text-white font-medium">{contribution}</span>
            </div>
        </div>
    )
}

function MeetingCard({ meeting, rank, isCEO }) {
    const [expanded, setExpanded] = useState(false)

    const style = RANK_STYLES[rank - 1] || DEFAULT_STYLE
    const hasBreakdown = isCEO && meeting.attendeeBreakdown?.length > 0

    const formattedDate = meeting.date
        ? new Date(meeting.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : null

    return (
        <div className={cn(
            'rounded-xl border transition-all duration-200',
            style.ring,
            style.bg || 'bg-[hsl(var(--card))]',
            hasBreakdown && 'cursor-pointer hover:border-[hsl(var(--primary)/0.3)]',
        )}>
            {/* Main row */}
            <div
                className="flex items-center gap-4 p-4"
                onClick={() => hasBreakdown && setExpanded(e => !e)}
                role={hasBreakdown ? 'button' : undefined}
                tabIndex={hasBreakdown ? 0 : undefined}
                onKeyDown={e => e.key === 'Enter' && hasBreakdown && setExpanded(x => !x)}
                aria-expanded={hasBreakdown ? expanded : undefined}
            >
                {/* Rank badge */}
                <div className="w-9 shrink-0 flex flex-col items-center gap-0.5">
                    {rank <= 3 ? (
                        <Trophy className={cn('w-5 h-5', TROPHY_COLORS[rank - 1])} />
                    ) : (
                        <span className={cn('text-lg font-black tabular-nums leading-none', style.rankClass)}>
                            {rank}
                        </span>
                    )}
                    <span className="text-[8px] text-[hsl(var(--muted-foreground))]">#{rank}</span>
                </div>

                {/* Meeting info */}
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{meeting.title}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5">
                        {meeting.project && (
                            <Badge variant="default" className="text-[9px] py-0">{meeting.project}</Badge>
                        )}
                        <span className="flex items-center gap-1 text-[10px] text-[hsl(var(--muted-foreground))]">
                            <Clock className="w-2.5 h-2.5" />
                            {meeting.duration?.display || `${meeting.durationHours}h`}
                        </span>
                        <span className="flex items-center gap-1 text-[10px] text-[hsl(var(--muted-foreground))]">
                            <Users className="w-2.5 h-2.5" />
                            {meeting.attendance?.total || 0} attendees
                        </span>
                        {formattedDate && (
                            <span className="flex items-center gap-1 text-[10px] text-[hsl(var(--muted-foreground))]">
                                <Calendar className="w-2.5 h-2.5" />
                                {formattedDate}
                            </span>
                        )}
                    </div>
                </div>

                {/* Cost + expand */}
                <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                        <div className="text-base font-bold text-white tabular-nums">
                            {meeting.cost?.display || `$${(meeting.costCents / 100).toFixed(2)}`}
                        </div>
                        <div className="text-[10px] text-[hsl(var(--muted-foreground))]">
                            {meeting.costPerHour?.display || ''}/hr
                        </div>
                    </div>
                    {hasBreakdown && (
                        expanded
                            ? <ChevronUp className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                            : <ChevronDown className="w-4 h-4 text-[hsl(var(--muted-foreground))]" />
                    )}
                </div>
            </div>

            {/* Expanded attendee breakdown (CEO only) */}
            {expanded && hasBreakdown && (
                <div className="px-4 pb-4 border-t border-[hsl(var(--border))] pt-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[hsl(var(--muted-foreground))] mb-2">
                        Attendee Cost Breakdown
                    </p>
                    <div className="space-y-0.5">
                        {meeting.attendeeBreakdown.map((att, i) => (
                            <AttendeeBreakdownRow key={i} att={att} />
                        ))}
                    </div>
                    {meeting.attendance?.unresolved > 0 && (
                        <p className="text-[10px] text-amber-400/70 mt-2">
                            {meeting.attendance.unresolved} attendee(s) excluded — no salary record
                        </p>
                    )}
                </div>
            )}
        </div>
    )
}

// ── Chart tooltip ─────────────────────────────────────────────────────────
function WallTooltip({ active, payload }) {
    if (!active || !payload?.length) return null
    const d = payload[0]
    return (
        <div className="rounded-xl bg-[hsl(var(--card))] border border-[hsl(var(--border))] p-3 shadow-2xl text-xs">
            <p className="font-semibold text-white mb-1 max-w-[180px] truncate">{d.payload.title}</p>
            <p className="text-[hsl(var(--muted-foreground))]">Cost: <span className="text-white font-medium">
                {d.payload.displayCost}</span></p>
        </div>
    )
}

// ── Main Component ────────────────────────────────────────────────────────
export function WallOfShame() {
    const { meetings, loading, privacyMode } = useDashboard()
    const isCEO = privacyMode === 'ceo'

    if (loading) {
        return (
            <div className="space-y-4">
                <Skeleton className="h-7 w-56" />
                <div className="space-y-3">
                    {[...Array(8)].map((_, i) => (
                        <Skeleton key={i} className="h-20 w-full rounded-xl" />
                    ))}
                </div>
            </div>
        )
    }

    if (!meetings?.meetings?.length) return null

    const top10 = meetings.meetings.slice(0, 10)
    const totalShownCents = top10.reduce((s, m) => s + (m.cost?.cents || 0), 0)
    const totalAllCents = meetings.summary?.totalCost?.cents || 0
    const shareOfAll = totalAllCents > 0 ? ((totalShownCents / totalAllCents) * 100).toFixed(0) : 0

    // Chart data — top 8 for the bar chart
    const chartData = top10.slice(0, 8).map(m => ({
        title: m.title.length > 22 ? m.title.slice(0, 20) + '…' : m.title,
        value: m.cost?.cents || 0,
        displayCost: m.cost?.display || '',
    }))

    const BAR_COLORS = [
        '#F59E0B', '#F59E0B', '#94A3B8',
        '#94A3B8', '#3B82F6', '#3B82F6',
        '#3B82F6', '#3B82F6',
    ]

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="flex items-start justify-between">
                <div>
                    <h2 className="text-base font-semibold text-white">Wall of Shame</h2>
                    <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">
                        Top 10 most expensive meetings · {shareOfAll}% of total HR meeting spend
                    </p>
                </div>
                <div className="text-right">
                    <div className="text-lg font-bold text-white tabular-nums">
                        ${(totalShownCents / 100).toLocaleString('en-US', { minimumFractionDigits: 0 })}
                    </div>
                    <div className="text-[10px] text-[hsl(var(--muted-foreground))]">combined</div>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                {/* ── Meeting cards (2/3) ── */}
                <div className="xl:col-span-2 space-y-2.5">
                    {isCEO && (
                        <p className="text-[10px] text-[hsl(var(--muted-foreground))] mb-1">
                            ↓ Click any meeting to see the attendee cost breakdown
                        </p>
                    )}
                    {top10.map((m, i) => (
                        <MeetingCard
                            key={m.meetingId}
                            meeting={m}
                            rank={i + 1}
                            isCEO={isCEO}
                        />
                    ))}

                    {meetings.uncostedMeetings?.length > 0 && (
                        <div className="flex items-center gap-2 p-3 rounded-xl border border-amber-500/20 bg-amber-500/5">
                            <BarChart2 className="w-4 h-4 text-amber-400 shrink-0" />
                            <p className="text-[11px] text-amber-400">
                                {meetings.uncostedMeetings.length} meeting(s) excluded — no project assignment or unresolved attendees
                            </p>
                        </div>
                    )}
                </div>

                {/* ── Side: cost chart + stats (1/3) ── */}
                <div className="space-y-4">
                    <Card>
                        <CardHeader><CardTitle>Cost Ranking</CardTitle></CardHeader>
                        <CardContent>
                            <ResponsiveContainer width="100%" height={280}>
                                <BarChart
                                    data={chartData}
                                    layout="vertical"
                                    barSize={12}
                                    margin={{ left: 0, right: 12, top: 0, bottom: 0 }}
                                >
                                    <CartesianGrid
                                        strokeDasharray="3 3"
                                        horizontal={false}
                                        stroke="hsl(216 34% 17%)"
                                    />
                                    <XAxis
                                        type="number"
                                        tickFormatter={v =>
                                            `$${(v / 100).toLocaleString('en-US', { notation: 'compact', maximumSignificantDigits: 3 })}`
                                        }
                                        tick={{ fill: 'hsl(215 20% 55%)', fontSize: 9 }}
                                        axisLine={false}
                                        tickLine={false}
                                    />
                                    <YAxis
                                        type="category"
                                        dataKey="title"
                                        tick={{ fill: 'hsl(215 20% 55%)', fontSize: 9 }}
                                        axisLine={false}
                                        tickLine={false}
                                        width={80}
                                    />
                                    <Tooltip content={<WallTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                                    <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                                        {chartData.map((_, i) => (
                                            <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>

                    {/* Summary stats */}
                    <Card>
                        <CardContent className="p-4 space-y-3">
                            {[
                                {
                                    label: 'Most expensive',
                                    value: top10[0]?.cost?.display || '—',
                                    sub: top10[0]?.title?.slice(0, 28) + (top10[0]?.title?.length > 28 ? '…' : '') || '—',
                                },
                                {
                                    label: 'Average (top 10)',
                                    value: top10.length > 0
                                        ? `$${((totalShownCents / top10.length) / 100).toFixed(0)}`
                                        : '—',
                                    sub: `across ${top10.length} meetings`,
                                },
                                {
                                    label: 'Meetings total',
                                    value: meetings.summary?.totalMeetingCount || meetings.meetings.length,
                                    sub: `${meetings.summary?.costedMeetingCount || 0} with cost data`,
                                },
                            ].map(s => (
                                <div key={s.label} className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-[hsl(var(--muted-foreground))]">{s.label}</p>
                                        <p className="text-[10px] text-[hsl(var(--muted-foreground)/0.6)] truncate max-w-[120px]">{s.sub}</p>
                                    </div>
                                    <span className="text-sm font-bold text-white tabular-nums">{s.value}</span>
                                </div>
                            ))}
                        </CardContent>
                    </Card>

                    {/* PM view privacy note */}
                    {!isCEO && (
                        <div className="flex items-start gap-2 p-3 rounded-xl border border-[hsl(var(--primary)/0.2)] bg-[hsl(var(--primary)/0.04)]">
                            <DollarSign className="w-3.5 h-3.5 text-[hsl(var(--primary))] mt-0.5 shrink-0" />
                            <p className="text-[10px] text-[hsl(var(--muted-foreground))] leading-relaxed">
                                Switch to <span className="text-white font-medium">CEO View</span> to see per-attendee salary cost breakdowns.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}
