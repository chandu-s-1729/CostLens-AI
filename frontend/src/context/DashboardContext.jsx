/**
 * DashboardContext
 *
 * Global state owner for all dashboard data.
 * Fetches all five API sources in parallel on mount and on manual refresh.
 *
 * Data exposed:
 *   totalCost   — GET /cost/total
 *   projects    — GET /cost/projects
 *   meetings    — GET /cost/meetings
 *   leakage     — GET /cost/leakage
 *   cfoInsights — GET /cfo-insights   ← full CFO analysis report
 *
 * Privacy modes:
 *   'ceo' — full financial detail including salary rates and dollar totals
 *   'pm'  — project-level data only; salary and org-wide financials hidden
 */
import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import { api } from '@/lib/api'

const DashboardContext = createContext(null)

export function DashboardProvider({ children }) {
    const [privacyMode, setPrivacyMode] = useState('ceo')

    const [totalCost, setTotalCost] = useState(null)
    const [projects, setProjects] = useState(null)
    const [meetings, setMeetings] = useState(null)
    const [leakage, setLeakage] = useState(null)
    const [cfoInsights, setCFOInsights] = useState(null)

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [lastRefresh, setLastRefresh] = useState(null)

    const fetchAll = useCallback(async () => {
        setLoading(true)
        setError(null)
        try {
            const [tc, pr, mt, lk, cfo] = await Promise.all([
                api.getTotalHRCost(),
                api.getCostPerProject(),
                api.getCostPerMeeting(),
                api.getCostLeakage(),
                api.getCFOInsights(),
            ])
            setTotalCost(tc.data)
            setProjects(pr.data)
            setMeetings(mt.data)
            setLeakage(lk.data)
            setCFOInsights(cfo.data)
            setLastRefresh(new Date())
        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { fetchAll() }, [fetchAll])

    return (
        <DashboardContext.Provider value={{
            privacyMode, setPrivacyMode,
            totalCost, projects, meetings, leakage, cfoInsights,
            loading, error, lastRefresh,
            refresh: fetchAll,
        }}>
            {children}
        </DashboardContext.Provider>
    )
}

export const useDashboard = () => {
    const ctx = useContext(DashboardContext)
    if (!ctx) throw new Error('useDashboard must be used within DashboardProvider')
    return ctx
}
