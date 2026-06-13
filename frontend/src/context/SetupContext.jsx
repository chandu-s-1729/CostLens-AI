/**
 * SetupContext
 *
 * Controls whether the user sees the Data Sources setup page or the dashboard.
 * Surfaces demo mode state to the entire app (badge in header, etc.).
 */
import { createContext, useContext, useState, useCallback } from 'react'
import { useDataSources } from '@/hooks/useDataSources'

const SetupContext = createContext(null)

export function SetupProvider({ children }) {
    const sources = useDataSources()
    const [isConfigured, setIsConfigured] = useState(false)
    const [dataPayload, setDataPayload] = useState(null)

    const configure = useCallback(() => {
        if (!sources.isReady) return
        setDataPayload({
            apiKey: sources.apiKey,
            employees: sources.employees.records,
            meetings: sources.meetings.records,
            projects: sources.projects.records,
            isDemo: sources.isDemo,
        })
        setIsConfigured(true)
    }, [sources])

    const reconfigure = useCallback(() => {
        setIsConfigured(false)
    }, [])

    return (
        <SetupContext.Provider value={{
            ...sources,
            isConfigured,
            dataPayload,
            configure,
            reconfigure,
        }}>
            {children}
        </SetupContext.Provider>
    )
}

export const useSetup = () => {
    const ctx = useContext(SetupContext)
    if (!ctx) throw new Error('useSetup must be used within SetupProvider')
    return ctx
}
