/**
 * App.jsx — CostLens AI Root Shell
 *
 * Application flow:
 *
 *   1. SetupProvider mounts — isConfigured = false
 *   2. DataSourcesPage renders (API key + 3 CSV uploads)
 *   3. User completes all 4 steps → clicks "Generate Cost Intelligence"
 *   4. SetupContext sets isConfigured = true, stores parsed data payload
 *   5. DashboardProvider mounts and fetches all API data
 *   6. DashboardShell renders with full sidebar navigation
 *   7. User can click "Reconfigure" in Header to return to step 2
 *
 * Tailwind v4 notes:
 *   - @tailwindcss/vite plugin — no tailwind.config.js needed
 *   - @import "tailwindcss" in index.css
 *   - @theme block defines all design tokens
 */
import { useState } from 'react'
import { SetupProvider, useSetup } from '@/context/SetupContext'
import { DashboardProvider } from '@/context/DashboardContext'
import { DataSourcesPage } from '@/components/setup/DataSourcesPage'
import { Sidebar } from '@/components/layout/Sidebar'
import { Header } from '@/components/layout/Header'
import { ErrorBanner } from '@/components/layout/ErrorBanner'
import { ExecutiveSummary } from '@/components/sections/ExecutiveSummary'
import { ProjectCostDistribution } from '@/components/sections/ProjectCostDistribution'
import { CostLeakageVisualization } from '@/components/sections/CostLeakageVisualization'
import { WallOfShame } from '@/components/sections/WallOfShame'
import { AICFOInsights } from '@/components/sections/AICFOInsights'

// ── Dashboard shell (shown after configuration) ───────────────────────────────
function DashboardShell() {
  const [activeSection, setActiveSection] = useState('overview')

  const sections = {
    overview: <ExecutiveSummary />,
    projects: <ProjectCostDistribution />,
    leakage: <CostLeakageVisualization />,
    wall: <WallOfShame />,
    insights: <AICFOInsights />,
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[hsl(var(--background))]">
      <Sidebar active={activeSection} onChange={setActiveSection} />

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <Header section={activeSection} />
        <ErrorBanner />

        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-[1400px] mx-auto">
            {sections[activeSection]}
          </div>
        </main>
      </div>
    </div>
  )
}

// ── Route gate — setup vs dashboard ─────────────────────────────────────────
function AppRouter() {
  const { isConfigured } = useSetup()

  if (!isConfigured) {
    return <DataSourcesPage />
  }

  return (
    <DashboardProvider>
      <DashboardShell />
    </DashboardProvider>
  )
}

// ── Root ──────────────────────────────────────────────────────────────────────
export default function App() {
  return (
    <SetupProvider>
      <AppRouter />
    </SetupProvider>
  )
}
