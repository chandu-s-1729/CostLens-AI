/**
 * Section 2 — Project Cost Distribution
 * Pie chart + detailed table with budget utilisation bars
 */
import {
    PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend
} from 'recharts'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { useDashboard } from '@/context/DashboardContext'

const PALETTE = [
    '#3B82F6', '#8B5CF6', '#06B6D4', '#10B981',
    '#F59E0B', '#EF4444', '#EC4899', '#6366F1',
]

const STATUS_BADGE = {
    on_track: 'success',
    at_risk: 'warning',
    over_budget: 'danger',
    no_budget: 'muted',
}

const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null
    const d = payload[0].payload
    return (
        <div className="rounded-xl bg-[hsl(var(--card))] border border-[hsl(var(--border))] p-3 shadow-2xl text-xs">
            <div className="font-semibold text-white mb-1">{d.name}</div>
            <div className="text-[hsl(var(--muted-foreground))]">Cost: <span className="text-white">{d.display}</span></div>
            <div className="text-[hsl(var(--muted-foreground))]">Share: <span className="text-white">{d.sharePct}%</span></div>
            <div className="text-[hsl(var(--muted-foreground))]">Meetings: <span className="text-white">{d.meetingCount}</span></div>
        </div>
    )
}

const renderCustomLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
    if (percent < 0.05) return null
    const RADIAN = Math.PI / 180
    const r = innerRadius + (outerRadius - innerRadius) * 0.55
    const x = cx + r * Math.cos(-midAngle * RADIAN)
    const y = cy + r * Math.sin(-midAngle * RADIAN)
    return (
        <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight={600}>
            {`${(percent * 100).toFixed(0)}%`}
        </text>
    )
}

export function ProjectCostDistribution() {
    const { projects, loading } = useDashboard()

    if (loading) {
        return (
            <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
                <Card className="xl:col-span-2"><CardContent className="p-5"><Skeleton className="h-64 w-full rounded-xl" /></CardContent></Card>
                <Card className="xl:col-span-3"><CardContent className="p-5 space-y-3">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</CardContent></Card>
            </div>
        )
    }

    if (!projects?.projects?.length) return null

    const pieData = projects.projects.map((p, i) => ({
        name: p.projectName,
        value: p.cost.cents,
        display: p.cost.display,
        sharePct: p.sharePct,
        meetingCount: p.meetingCount,
        color: PALETTE[i % PALETTE.length],
    }))

    const totalCost = projects.summary.totalCost.display

    return (
        <div className="space-y-4">
            <div>
                <h2 className="text-base font-semibold text-white">Project Cost Distribution</h2>
                <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5">
                    HR meeting costs attributed to each project · Total: {totalCost}
                </p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
                {/* Pie Chart */}
                <Card className="xl:col-span-2">
                    <CardHeader>
                        <CardTitle>Cost Share</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={280}>
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={70}
                                    outerRadius={110}
                                    paddingAngle={2}
                                    dataKey="value"
                                    labelLine={false}
                                    label={renderCustomLabel}
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell key={entry.name} fill={entry.color} stroke="transparent" />
                                    ))}
                                </Pie>
                                <Tooltip content={<CustomTooltip />} />
                                <Legend
                                    formatter={(value) => (
                                        <span className="text-xs text-[hsl(var(--muted-foreground))]">{value}</span>
                                    )}
                                />
                            </PieChart>
                        </ResponsiveContainer>

                        {/* Center stat */}
                        <div className="text-center -mt-2">
                            <div className="text-xs text-[hsl(var(--muted-foreground))]">
                                {projects.summary.budgetHealth.overBudget > 0 && (
                                    <Badge variant="danger">{projects.summary.budgetHealth.overBudget} over budget</Badge>
                                )}
                                {projects.summary.budgetHealth.atRisk > 0 && (
                                    <Badge variant="warning" className="ml-1">{projects.summary.budgetHealth.atRisk} at risk</Badge>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Detailed table */}
                <Card className="xl:col-span-3">
                    <CardHeader>
                        <CardTitle>Project Breakdown</CardTitle>
                    </CardHeader>
                    <CardContent className="divide-y divide-[hsl(var(--border))]">
                        {projects.projects.map((p, i) => (
                            <div key={p.projectName} className="py-3 first:pt-0 last:pb-0">
                                <div className="flex items-center justify-between mb-1.5">
                                    <div className="flex items-center gap-2">
                                        <div
                                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                                            style={{ backgroundColor: PALETTE[i % PALETTE.length] }}
                                        />
                                        <span className="text-sm font-medium text-white truncate max-w-[160px]">
                                            {p.projectName}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <span className="text-sm font-semibold text-white">{p.cost.display}</span>
                                        {p.budget && (
                                            <Badge variant={STATUS_BADGE[p.budget.status] || 'muted'} className="text-[10px]">
                                                {p.budget.utilizationDisplay}
                                            </Badge>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    {p.budget ? (
                                        <Progress
                                            value={Math.min(p.budget.utilizationPct, 100)}
                                            className="flex-1 h-1"
                                            barClassName={
                                                p.budget.status === 'over_budget' ? 'bg-red-500' :
                                                    p.budget.status === 'at_risk' ? 'bg-amber-500' :
                                                        'bg-emerald-500'
                                            }
                                        />
                                    ) : (
                                        <Progress value={p.sharePct} className="flex-1 h-1" />
                                    )}
                                    <span className="text-[10px] text-[hsl(var(--muted-foreground))] w-16 text-right shrink-0">
                                        {p.meetingCount} meetings
                                    </span>
                                </div>

                                {p.budget && (
                                    <div className="flex gap-3 mt-1 text-[10px] text-[hsl(var(--muted-foreground))]">
                                        <span>Budget: {p.budget.allocated.display}</span>
                                        {p.budget.variance && (
                                            <span className={p.budget.variance.direction === 'over' ? 'text-red-400' : 'text-emerald-400'}>
                                                {p.budget.variance.sign}{p.budget.variance.display} {p.budget.variance.direction}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}
