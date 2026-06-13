/**
 * hooks/useDataSources.js
 *
 * Owns all state and validation for the Data Sources Configuration page.
 *
 * Manages:
 *   - Gemini API key (session-only, never persisted to localStorage or DB)
 *   - Three CSV uploads: employees, meetings, projects
 *   - Per-field validation state
 *   - Overall readiness (isReady = all required inputs are valid)
 *   - Demo mode: loadDemoData() bypasses file upload entirely
 *
 * Delegates all CSV parsing to services/csvParserService.js (PapaParse-based).
 */
import { useState, useCallback, useMemo } from 'react'
import { parseCSV, readFileAsText, validateCSVFile } from '@/services/csvParserService'
import {
    DEMO_API_KEY,
    DEMO_EMPLOYEES,
    DEMO_MEETINGS,
    DEMO_PROJECTS,
} from '@/data/demoData'

// ── API Key validation ────────────────────────────────────────────────────────
const API_KEY_MIN_LENGTH = 20

function validateApiKey(value) {
    if (!value || value.trim().length === 0) return 'API key is required'
    if (value.trim().length < API_KEY_MIN_LENGTH) {
        return `API key must be at least ${API_KEY_MIN_LENGTH} characters`
    }
    return null
}

// ── Upload state factory ──────────────────────────────────────────────────────
function emptyUpload() {
    return {
        file: null,
        fileName: null,
        records: [],
        rowErrors: [],
        headerError: null,
        fileError: null,
        status: 'idle',   // 'idle' | 'parsing' | 'success' | 'error' | 'demo'
        meta: null,
    }
}

/** Builds the success-shaped upload state from pre-loaded demo records. */
function demoUpload(records, fileName) {
    return {
        file: null,
        fileName,
        records,
        rowErrors: [],
        headerError: null,
        fileError: null,
        status: 'demo',
        meta: {
            totalRows: records.length,
            validRows: records.length,
            skippedRows: 0,
            duplicateIds: [],
        },
    }
}

// ── Hook ──────────────────────────────────────────────────────────────────────
export function useDataSources() {
    // Gemini API key
    const [apiKey, setApiKeyRaw] = useState('')
    const [apiKeyTouched, setApiKeyTouched] = useState(false)
    const [isDemo, setIsDemo] = useState(false)

    const apiKeyError = useMemo(() => validateApiKey(apiKey), [apiKey])
    const apiKeyValid = apiKeyError === null

    const setApiKey = useCallback((value) => { setApiKeyRaw(value); setApiKeyTouched(true) }, [])
    const touchApiKey = useCallback(() => setApiKeyTouched(true), [])

    // CSV upload states
    const [employees, setEmployees] = useState(emptyUpload)
    const [meetings, setMeetings] = useState(emptyUpload)
    const [projects, setProjects] = useState(emptyUpload)

    // ── Demo mode loader ───────────────────────────────────────────────────────
    /**
     * Instantly loads all pre-built demo data and marks apiKey as valid.
     * Bypasses file upload and CSV parsing entirely.
     * Calling this a second time resets back to empty (toggle behaviour).
     */
    const loadDemoData = useCallback(() => {
        if (isDemo) {
            // Toggle off — clear everything
            setApiKeyRaw('')
            setApiKeyTouched(false)
            setEmployees(emptyUpload())
            setMeetings(emptyUpload())
            setProjects(emptyUpload())
            setIsDemo(false)
            return
        }

        setApiKeyRaw(DEMO_API_KEY)
        setApiKeyTouched(true)
        setEmployees(demoUpload(DEMO_EMPLOYEES, 'demo-employees.csv'))
        setMeetings(demoUpload(DEMO_MEETINGS, 'demo-meetings.csv'))
        setProjects(demoUpload(DEMO_PROJECTS, 'demo-projects.csv'))
        setIsDemo(true)
    }, [isDemo])

    // ── Generic CSV upload handler ─────────────────────────────────────────────
    const handleCSVUpload = useCallback(async (type, file, setter) => {
        const { valid, error: fileError } = validateCSVFile(file)
        if (!valid) {
            setter(() => ({ ...emptyUpload(), fileError, status: 'error' }))
            return
        }

        setter(() => ({ ...emptyUpload(), file, fileName: file.name, status: 'parsing' }))

        try {
            const text = await readFileAsText(file)
            const { records, errors: rowErrors, headerErrors, meta } = parseCSV(type, text)

            if (headerErrors.length > 0) {
                setter(() => ({
                    ...emptyUpload(),
                    file, fileName: file.name,
                    status: 'error',
                    headerError: headerErrors.join(' | '),
                    meta,
                }))
                return
            }

            setter(() => ({
                ...emptyUpload(),
                file, fileName: file.name,
                status: records.length > 0 ? 'success' : 'error',
                records,
                rowErrors,
                fileError: records.length === 0 ? 'No valid rows found in file' : null,
                meta,
            }))
        } catch (err) {
            setter(() => ({
                ...emptyUpload(),
                file, fileName: file.name,
                status: 'error',
                fileError: err.message,
            }))
        }
    }, [])

    const uploadEmployees = useCallback((f) => handleCSVUpload('employees', f, setEmployees), [handleCSVUpload])
    const uploadMeetings = useCallback((f) => handleCSVUpload('meetings', f, setMeetings), [handleCSVUpload])
    const uploadProjects = useCallback((f) => handleCSVUpload('projects', f, setProjects), [handleCSVUpload])

    const removeEmployees = useCallback(() => { setEmployees(emptyUpload()); if (isDemo) setIsDemo(false) }, [isDemo])
    const removeMeetings = useCallback(() => { setMeetings(emptyUpload()); if (isDemo) setIsDemo(false) }, [isDemo])
    const removeProjects = useCallback(() => { setProjects(emptyUpload()); if (isDemo) setIsDemo(false) }, [isDemo])

    // ── Readiness ──────────────────────────────────────────────────────────────
    // Demo uploads use status='demo' — treat same as 'success' for gate check
    const uploadReady = (u) => (u.status === 'success' || u.status === 'demo') && u.records.length > 0

    const isReady = useMemo(() => (
        apiKeyValid &&
        uploadReady(employees) &&
        uploadReady(meetings) &&
        uploadReady(projects)
    ), [apiKeyValid, employees, meetings, projects])

    return {
        apiKey,
        apiKeyError: apiKeyTouched ? apiKeyError : null,
        apiKeyValid,
        setApiKey,
        touchApiKey,
        isDemo,
        loadDemoData,
        employees, uploadEmployees, removeEmployees,
        meetings, uploadMeetings, removeMeetings,
        projects, uploadProjects, removeProjects,
        isReady,
    }
}
