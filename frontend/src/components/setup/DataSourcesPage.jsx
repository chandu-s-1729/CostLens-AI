/**
 * DataSourcesPage.jsx — Data Sources Configuration
 *
 * Shown before the dashboard. Users must complete all 4 steps before
 * "Generate Cost Intelligence" is enabled.
 *
 * Demo Mode: "Load Demo Data" button pre-fills everything instantly so
 * judges can evaluate the app without any file uploads.
 */
import {
    Brain, Users, Calendar, FolderOpen,
    Sparkles, ArrowRight, CheckCircle2,
    FlaskConical, X,
} from 'lucide-react'
import { ApiKeyField } from '@/components/setup/ApiKeyField'
import { CsvUploadField } from '@/components/setup/CsvUploadField'
import { useSetup } from '@/context/SetupContext'
import { cn } from '@/lib/utils'

// ── CSV schema metadata ───────────────────────────────────────────────────────
const EMPLOYEE_COLUMNS = ['employeeId', 'employeeName', 'designation', 'hourlyRate']
const EMPLOYEE_EXAMPLE = `employeeId,employeeName,designation,hourlyRate
EMP001,Alex Rivera,Staff Engineer,107
EMP002,Jordan Kim,Senior Engineer,90`

const MEETING_COLUMNS = ['meetingId', 'title', 'description', 'durationHours', 'attendees']
const MEETING_EXAMPLE = `meetingId,title,description,durationHours,attendees
MT001,Sprint Planning,React migration planning,2,EMP001|EMP002
MT002,Design Review,UI component review,1,EMP001`

const PROJECT_COLUMNS = ['projectId', 'projectName', 'projectDescription']
const PROJECT_EXAMPLE = `projectId,projectName,projectDescription
PRJ001,Frontend Modernization,React migration initiative
PRJ002,Client Bravo Onboarding,Client onboarding activities`

// ── Sub-components ────────────────────────────────────────────────────────────

function DemoBanner({ isDemo, onToggle }) {
    if (!isDemo) return null
    return (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-violet-500/30 bg-violet-500/8">
            <div className="flex items-center gap-2.5">
                <FlaskConical className="w-4 h-4 text-violet-400 shrink-0" />
                <div>
                    <span className="text-sm font-semibold text-violet-300">Demo Mode Active</span>
                    <p className="text-[10px] text-violet-400/70 mt-0.5">
                        15 employees · 20 meetings · 7 projects pre-loaded. Click "Generate Cost Intelligence" to explore the dashboard.
                    </p>
                </div>
            </div>
            <button
                onClick={onToggle}
                className="shrink-0 p-1.5 rounded-lg text-violet-400/60 hover:text-violet-300 hover:bg-violet-500/15 transition-all"
                aria-label="Exit demo mode"
            >
                <X className="w-3.5 h-3.5" />
            </button>
        </div>
    )
}

function StatusPill({ icon: Icon, label, count, loaded, demo }) {
    const isLoaded = loaded && count > 0
    return (
        <div className={cn(
            'flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium transition-all',
            demo ? 'border-violet-500/30 bg-violet-500/8 text-violet-300' :
                isLoaded ? 'border-emerald-500/30 bg-emerald-500/8 text-emerald-400' :
                    'border-[hsl(var(--border))] bg-[hsl(var(--secondary))] text-[hsl(var(--muted-foreground))]',
        )}>
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{label}:</span>
            <span className={cn(
                'font-bold tabular-nums',
                demo ? 'text-violet-300' : isLoaded ? 'text-emerald-400' : 'text-[hsl(var(--muted-foreground))]',
            )}>
                {isLoaded ? count : '—'}
            </span>
            {isLoaded && !demo && <CheckCircle2 className="w-3 h-3 shrink-0" />}
            {demo && <FlaskConical className="w-3 h-3 shrink-0 text-violet-400" />}
        </div>
    )
}

function SectionHeading({ step, title, description }) {
    return (
        <div className="flex items-start gap-3 mb-5">
            <div className="w-6 h-6 rounded-full bg-[hsl(var(--primary)/0.15)] border border-[hsl(var(--primary)/0.3)] flex items-center justify-center shrink-0 mt-0.5">
                <span className="text-[10px] font-bold text-[hsl(var(--primary))]">{step}</span>
            </div>
            <div>
                <h3 className="text-sm font-semibold text-white">{title}</h3>
                <p className="text-xs text-[hsl(var(--muted-foreground))] mt-0.5 leading-relaxed">{description}</p>
            </div>
        </div>
    )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export function DataSourcesPage() {
    const {
        apiKey, apiKeyError, setApiKey, touchApiKey,
        employees, uploadEmployees, removeEmployees,
        meetings, uploadMeetings, removeMeetings,
        projects, uploadProjects, removeProjects,
        isReady, isDemo, loadDemoData, configure,
    } = useSetup()

    const readySteps = [
        apiKey.trim().length >= 20,
        (employees.status === 'success' || employees.status === 'demo') && employees.records.length > 0,
        (meetings.status === 'success' || meetings.status === 'demo') && meetings.records.length > 0,
        (projects.status === 'success' || projects.status === 'demo') && projects.records.length > 0,
    ]
    const completedCount = readySteps.filter(Boolean).length

    return (
        <div className="min-h-screen bg-[hsl(var(--background))] overflow-y-auto">
            <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">

                {/* ── Hero ─────────────────────────────────────────────────────── */}
                <div className="text-center space-y-3">
                    <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full border border-[hsl(var(--primary)/0.3)] bg-[hsl(var(--primary)/0.06)] mb-2">
                        <div className="w-7 h-7 rounded-lg bg-[hsl(var(--primary))] flex items-center justify-center">
                            <Brain className="w-4 h-4 text-white" />
                        </div>
                        <span className="text-sm font-bold text-white">CostLens AI</span>
                        <Sparkles className="w-3.5 h-3.5 text-[hsl(var(--primary))]" />
                    </div>

                    <h1 className="text-2xl font-bold text-white tracking-tight">
                        Configure Your Data Sources
                    </h1>
                    <p className="text-sm text-[hsl(var(--muted-foreground))] max-w-lg mx-auto leading-relaxed">
                        Provide your Gemini API key and upload HR data files, or load the
                        demo dataset to explore the dashboard immediately.
                    </p>

                    {/* ── Demo Mode button ──────────────────────────────────────── */}
                    <div className="flex items-center justify-center gap-3 pt-1">
                        <button
                            type="button"
                            onClick={loadDemoData}
                            className={cn(
                                'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-all duration-150',
                                isDemo
                                    ? 'bg-violet-500/15 border-violet-500/40 text-violet-300 hover:bg-violet-500/25'
                                    : 'bg-[hsl(var(--card))] border-[hsl(var(--border))] text-white hover:border-violet-500/50 hover:bg-violet-500/8 hover:text-violet-300',
                            )}
                        >
                            <FlaskConical className="w-4 h-4" />
                            {isDemo ? 'Exit Demo Mode' : 'Load Demo Data'}
                            {!isDemo && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-400 ml-0.5">
                                    Instant
                                </span>
                            )}
                        </button>

                        {!isDemo && (
                            <span className="text-xs text-[hsl(var(--muted-foreground))]">
                                or fill the form below with your own data
                            </span>
                        )}
                    </div>

                    {/* Progress bar */}
                    <div className="flex items-center justify-center gap-2 mt-2">
                        {readySteps.map((done, i) => (
                            <div
                                key={i}
                                className={cn(
                                    'h-1.5 rounded-full transition-all duration-300',
                                    done
                                        ? isDemo ? 'w-12 bg-violet-500' : 'w-12 bg-[hsl(var(--primary))]'
                                        : 'w-8 bg-[hsl(var(--border))]',
                                )}
                            />
                        ))}
                        <span className="text-xs text-[hsl(var(--muted-foreground))] ml-2">
                            {completedCount}/4 complete
                        </span>
                    </div>
                </div>

                {/* ── Demo active banner ───────────────────────────────────────── */}
                <DemoBanner isDemo={isDemo} onToggle={loadDemoData} />

                {/* ── Form grid (dimmed in demo mode) ─────────────────────────── */}
                <div className={cn(
                    'grid grid-cols-1 xl:grid-cols-2 gap-6 transition-opacity duration-200',
                    isDemo && 'opacity-40 pointer-events-none select-none',
                )}>
                    {/* Left col */}
                    <div className="space-y-6">
                        <div className="rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-6">
                            <SectionHeading
                                step="1"
                                title="Gemini AI Connection"
                                description="Enter your Google Gemini API key to enable AI-powered meeting classification and CFO insights."
                            />
                            <ApiKeyField
                                value={isDemo ? '••••••••••••••••••••••••••••••••••••••' : apiKey}
                                error={isDemo ? null : apiKeyError}
                                onChange={setApiKey}
                                onBlur={touchApiKey}
                            />
                        </div>

                        <div className={cn(
                            'rounded-2xl border bg-[hsl(var(--card))] p-6 transition-all',
                            employees.status === 'success' ? 'border-emerald-500/25' :
                                employees.status === 'demo' ? 'border-violet-500/25' : 'border-[hsl(var(--border))]',
                        )}>
                            <SectionHeading
                                step="2"
                                title="Employee Salary Data"
                                description="Upload a CSV with employee IDs, names, designations, and hourly rates."
                            />
                            <CsvUploadField
                                label="Employee CSV"
                                icon={Users}
                                columns={EMPLOYEE_COLUMNS}
                                example={EMPLOYEE_EXAMPLE}
                                recordLabel="employees"
                                upload={employees}
                                onUpload={uploadEmployees}
                                onRemove={removeEmployees}
                            />
                        </div>
                    </div>

                    {/* Right col */}
                    <div className="space-y-6">
                        <div className={cn(
                            'rounded-2xl border bg-[hsl(var(--card))] p-6 transition-all',
                            meetings.status === 'success' ? 'border-emerald-500/25' :
                                meetings.status === 'demo' ? 'border-violet-500/25' : 'border-[hsl(var(--border))]',
                        )}>
                            <SectionHeading
                                step="3"
                                title="Meeting Records"
                                description="Upload a CSV of meetings with pipe-separated attendee IDs."
                            />
                            <CsvUploadField
                                label="Meetings CSV"
                                icon={Calendar}
                                columns={MEETING_COLUMNS}
                                example={MEETING_EXAMPLE}
                                recordLabel="meetings"
                                upload={meetings}
                                onUpload={uploadMeetings}
                                onRemove={removeMeetings}
                            />
                        </div>

                        <div className={cn(
                            'rounded-2xl border bg-[hsl(var(--card))] p-6 transition-all',
                            projects.status === 'success' ? 'border-emerald-500/25' :
                                projects.status === 'demo' ? 'border-violet-500/25' : 'border-[hsl(var(--border))]',
                        )}>
                            <SectionHeading
                                step="4"
                                title="Project Catalogue"
                                description="Upload a CSV of projects. Meetings will be attributed by the AI classification engine."
                            />
                            <CsvUploadField
                                label="Projects CSV"
                                icon={FolderOpen}
                                columns={PROJECT_COLUMNS}
                                example={PROJECT_EXAMPLE}
                                recordLabel="projects"
                                upload={projects}
                                onUpload={uploadProjects}
                                onRemove={removeProjects}
                            />
                        </div>
                    </div>
                </div>

                {/* ── Status bar + Generate ────────────────────────────────────── */}
                <div className={cn(
                    'rounded-2xl border bg-[hsl(var(--card))] p-6',
                    isDemo ? 'border-violet-500/25' : 'border-[hsl(var(--border))]',
                )}>
                    {/* Record counts */}
                    <div className="flex flex-wrap items-center gap-3 mb-5">
                        <StatusPill
                            icon={Users} label="Employees Loaded"
                            count={employees.records.length}
                            loaded={employees.status === 'success' || employees.status === 'demo'}
                            demo={employees.status === 'demo'}
                        />
                        <StatusPill
                            icon={Calendar} label="Meetings Loaded"
                            count={meetings.records.length}
                            loaded={meetings.status === 'success' || meetings.status === 'demo'}
                            demo={meetings.status === 'demo'}
                        />
                        <StatusPill
                            icon={FolderOpen} label="Projects Loaded"
                            count={projects.records.length}
                            loaded={projects.status === 'success' || projects.status === 'demo'}
                            demo={projects.status === 'demo'}
                        />
                    </div>

                    {/* Step checklist */}
                    <div className="grid grid-cols-2 xl:grid-cols-4 gap-2 mb-5">
                        {[
                            { label: 'Gemini API Key', done: readySteps[0] },
                            { label: 'Employee data', done: readySteps[1] },
                            { label: 'Meeting records', done: readySteps[2] },
                            { label: 'Project catalogue', done: readySteps[3] },
                        ].map(({ label, done }) => (
                            <div
                                key={label}
                                className={cn(
                                    'flex items-center gap-2 px-3 py-2 rounded-lg text-xs border transition-all',
                                    done && isDemo ? 'border-violet-500/25 bg-violet-500/6 text-violet-300' :
                                        done ? 'border-emerald-500/25 bg-emerald-500/6 text-emerald-400' :
                                            'border-[hsl(var(--border))] bg-[hsl(var(--secondary))] text-[hsl(var(--muted-foreground))]',
                                )}
                            >
                                <div className={cn(
                                    'w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center shrink-0',
                                    done && isDemo ? 'border-violet-400 bg-violet-500' :
                                        done ? 'border-emerald-500 bg-emerald-500' :
                                            'border-[hsl(var(--muted-foreground))]',
                                )}>
                                    {done && (
                                        <svg className="w-2 h-2 text-white" viewBox="0 0 8 8" fill="none">
                                            <path d="M1.5 4L3.5 6L6.5 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                    )}
                                </div>
                                {label}
                            </div>
                        ))}
                    </div>

                    {/* Generate button */}
                    <button
                        type="button"
                        onClick={configure}
                        disabled={!isReady}
                        className={cn(
                            'w-full flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl font-semibold text-sm transition-all duration-200',
                            isReady && isDemo
                                ? 'bg-violet-600 text-white hover:bg-violet-500 shadow-lg shadow-violet-500/25 active:scale-[0.99]'
                                : isReady
                                    ? 'bg-[hsl(var(--primary))] text-white hover:opacity-90 shadow-lg shadow-[hsl(var(--primary)/0.25)] active:scale-[0.99]'
                                    : 'bg-[hsl(var(--secondary))] text-[hsl(var(--muted-foreground))] cursor-not-allowed border border-[hsl(var(--border))]',
                        )}
                    >
                        {isReady ? (
                            <>
                                {isDemo
                                    ? <FlaskConical className="w-4 h-4" />
                                    : <Sparkles className="w-4 h-4" />
                                }
                                {isDemo ? 'Launch Demo Dashboard' : 'Generate Cost Intelligence'}
                                <ArrowRight className="w-4 h-4" />
                            </>
                        ) : (
                            <>
                                <span>Complete all 4 steps to continue</span>
                                <span className="text-xs opacity-60">({completedCount}/4)</span>
                            </>
                        )}
                    </button>

                    {!isReady && !isDemo && (
                        <p className="text-center text-xs text-[hsl(var(--muted-foreground))] mt-3">
                            All fields are required · your data stays in this browser session only
                        </p>
                    )}

                    {!isReady && isDemo && (
                        <p className="text-center text-xs text-violet-400/60 mt-3">
                            Demo data loaded — all steps complete ✓
                        </p>
                    )}
                </div>

                <p className="text-center text-[10px] text-[hsl(var(--muted-foreground))] pb-4">
                    Your API key and uploaded data are stored only in browser memory and never persisted or sent to third-party servers.
                </p>

            </div>
        </div>
    )
}
