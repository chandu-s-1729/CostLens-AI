/**
 * services/csvParserService.js
 *
 * CSV Parsing Layer — powered by PapaParse.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * WHY PAPAPARSE OVER THE HAND-ROLLED PARSER?
 *   PapaParse handles all RFC 4180 edge cases correctly:
 *     • Multi-line quoted fields
 *     • Escaped double-quotes inside quoted values
 *     • Mixed \r\n / \r / \n line endings across operating systems
 *     • BOM characters from Excel exports
 *     • Empty fields vs missing fields
 *   The hand-rolled parser in lib/csvParser.js worked for simple inputs
 *   but would silently misparse Excel-exported CSVs. PapaParse is the
 *   industry standard and eliminates that entire class of bug.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * RETURN SHAPE
 *
 *   Every function returns a ParseResult:
 *   {
 *     records:      object[]    — valid, clean records ready to use
 *     errors:       RowError[]  — per-row validation failures (rows skipped)
 *     headerErrors: string[]    — fatal column errors (no records will be returned)
 *     meta: {
 *       totalRows:    number    — raw data rows attempted (excl. header)
 *       validRows:    number    — records.length
 *       skippedRows:  number    — rows with validation errors
 *       duplicateIds: string[]  — IDs that appeared more than once
 *     }
 *   }
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * VALIDATION PERFORMED
 *
 *   ALL SCHEMAS
 *     ✓ Required columns present (case/space/underscore insensitive)
 *     ✓ Empty rows skipped silently
 *     ✓ Duplicate IDs flagged as errors (row skipped)
 *
 *   EMPLOYEES
 *     ✓ employeeId    — required, non-empty
 *     ✓ employeeName  — required, non-empty
 *     ✓ designation   — required, non-empty
 *     ✓ hourlyRate    — required, numeric, > 0, ≤ 100,000
 *
 *   MEETINGS
 *     ✓ meetingId     — required, non-empty
 *     ✓ title         — required, non-empty
 *     ✓ durationHours — required, numeric, > 0, ≤ 24
 *     ✓ attendees     — required, pipe-separated, at least one entry
 *     ✓ description   — optional (no validation error if empty)
 *
 *   PROJECTS
 *     ✓ projectId          — required, non-empty
 *     ✓ projectName        — required, non-empty (missing project names caught)
 *     ✓ projectDescription — optional
 *
 * ─────────────────────────────────────────────────────────────────────────────
 */

import Papa from 'papaparse'

// ─────────────────────────────────────────────────────────────────────────────
// Internal helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Normalises a header string for case/space/separator-insensitive matching.
 * "Employee Name", "employee_name", "EMPLOYEENAME" → "employeename"
 *
 * @param {string} h
 * @returns {string}
 */
function norm(h) {
    return String(h ?? '').toLowerCase().replace(/[\s_\-\.]/g, '')
}

/**
 * Validates that all required normalised column names exist in the parsed
 * header array. Returns an array of missing column names (empty = all OK).
 *
 * @param {string[]} parsedFields   Raw header names from PapaParse
 * @param {string[]} required       Required normalised names
 * @returns {string[]} missing normalised names
 */
function findMissingColumns(parsedFields, required) {
    const normFields = parsedFields.map(norm)
    return required.filter(r => !normFields.includes(r))
}

/**
 * Builds a column-lookup function over PapaParse's header-mapped row object.
 * PapaParse with `header: true` returns rows as `{ [headerName]: value }`.
 * We need to find the *original* header key that normalises to our target.
 *
 * @param {object} row         PapaParse row object
 * @param {string[]} rawFields Original header names from PapaParse
 * @returns {(normKey: string) => string}
 */
function makeGetter(row, rawFields) {
    // Build a map: normKey → originalKey
    const normToRaw = {}
    for (const f of rawFields) {
        normToRaw[norm(f)] = f
    }
    return (normKey) => {
        const rawKey = normToRaw[norm(normKey)]
        return rawKey !== undefined ? String(row[rawKey] ?? '').trim() : ''
    }
}

/**
 * Checks whether a PapaParse row is entirely empty (all cells blank/whitespace).
 * @param {object} row
 * @returns {boolean}
 */
function isEmptyRow(row) {
    return Object.values(row).every(v => String(v ?? '').trim() === '')
}

/**
 * Validates that a file is a .csv, non-empty, and within the size cap.
 * @param {File} file
 * @returns {{ valid: boolean, error: string | null }}
 */
export function validateCSVFile(file) {
    if (!file) return { valid: false, error: 'No file selected' }
    const ext = file.name.split('.').pop().toLowerCase()
    if (ext !== 'csv') return { valid: false, error: `Only .csv files are accepted. Received: .${ext}` }
    if (file.size === 0) return { valid: false, error: 'File is empty' }
    if (file.size > 5 * 1024 * 1024) return { valid: false, error: 'File exceeds the 5 MB size limit' }
    return { valid: true, error: null }
}

/**
 * Reads a File object into a string using FileReader.
 * @param {File} file
 * @returns {Promise<string>}
 */
export function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = (e) => resolve(e.target.result)
        reader.onerror = () => reject(new Error(`Could not read file: ${file.name}`))
        reader.readAsText(file, 'UTF-8')
    })
}

/**
 * Parses a CSV string with PapaParse.
 * Returns raw PapaParse result — callers use the schema-specific wrappers below.
 *
 * @param {string} csvText
 * @returns {{ data: object[], fields: string[], errors: object[] }}
 */
function parsePapa(csvText) {
    const result = Papa.parse(csvText, {
        header: true,     // use first row as keys
        skipEmptyLines: true,     // skip rows where all cells are blank
        trimHeaders: true,     // trim whitespace from header names
        transform: (v) => v, // keep raw strings — we'll trim per field below
        dynamicTyping: false,    // keep everything as strings; we cast ourselves
    })

    return {
        data: result.data || [],
        fields: result.meta?.fields || [],
        errors: result.errors || [],
    }
}

/**
 * Builds the empty meta object returned on fatal header errors.
 */
function fatalResult(headerErrors) {
    return {
        records: [],
        errors: [],
        headerErrors,
        meta: { totalRows: 0, validRows: 0, skippedRows: 0, duplicateIds: [] },
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. parseEmployeesCSV
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Parses and validates an Employee salary CSV.
 *
 * Required columns: employeeId, employeeName, designation, hourlyRate
 *
 * Validations:
 *   • All required columns present
 *   • employeeId non-empty
 *   • employeeName non-empty
 *   • designation non-empty
 *   • hourlyRate: numeric, > 0, ≤ 100,000
 *   • Duplicate employeeId
 *
 * @param {string} csvText   Raw CSV content
 * @returns {ParseResult}
 */
export function parseEmployeesCSV(csvText) {
    const REQUIRED = ['employeeid', 'employeename', 'designation', 'hourlyrate']

    const { data, fields, errors: parseErrors } = parsePapa(csvText)

    // ── Header validation ────────────────────────────────────────────────────
    const missing = findMissingColumns(fields, REQUIRED)
    if (missing.length > 0) {
        return fatalResult([
            `Missing required column(s): ${missing.join(', ')}`,
            `Columns found in file: ${fields.join(', ') || '(none)'}`,
            `Expected: employeeId, employeeName, designation, hourlyRate`,
        ])
    }

    const records = []
    const errors = []
    const seenIds = new Set()
    const duplicateIds = []

    data.forEach((row, idx) => {
        const rowNum = idx + 2 // +2 because row 1 is the header
        if (isEmptyRow(row)) return  // skip entirely blank rows

        const get = makeGetter(row, fields)
        const rowErrors = []

        const employeeId = get('employeeId')
        const employeeName = get('employeeName')
        const designation = get('designation')
        const hourlyRateRaw = get('hourlyRate')

        // Validate employeeId
        if (!employeeId) {
            rowErrors.push(`Row ${rowNum}: employeeId is empty`)
        } else if (seenIds.has(employeeId)) {
            rowErrors.push(`Row ${rowNum}: Duplicate employeeId "${employeeId}"`)
            if (!duplicateIds.includes(employeeId)) duplicateIds.push(employeeId)
        } else {
            seenIds.add(employeeId)
        }

        // Validate employeeName
        if (!employeeName) {
            rowErrors.push(`Row ${rowNum}: employeeName is empty`)
        }

        // Validate designation
        if (!designation) {
            rowErrors.push(`Row ${rowNum}: designation is empty`)
        }

        // Validate hourlyRate
        const hourlyRate = parseFloat(hourlyRateRaw)
        if (!hourlyRateRaw) {
            rowErrors.push(`Row ${rowNum}: hourlyRate is missing`)
        } else if (isNaN(hourlyRate)) {
            rowErrors.push(`Row ${rowNum}: hourlyRate "${hourlyRateRaw}" is not a valid number`)
        } else if (hourlyRate <= 0) {
            rowErrors.push(`Row ${rowNum}: hourlyRate must be greater than 0 (got ${hourlyRate})`)
        } else if (hourlyRate > 100_000) {
            rowErrors.push(`Row ${rowNum}: hourlyRate ${hourlyRate} exceeds the maximum of 100,000`)
        }

        if (rowErrors.length > 0) {
            errors.push(...rowErrors)
        } else {
            records.push({
                employeeId,
                employeeName,
                designation,
                hourlyRate,
            })
        }
    })

    return {
        records,
        errors,
        headerErrors: [],
        meta: {
            totalRows: data.filter(r => !isEmptyRow(r)).length,
            validRows: records.length,
            skippedRows: data.filter(r => !isEmptyRow(r)).length - records.length,
            duplicateIds,
        },
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. parseMeetingsCSV
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Parses and validates a Meetings CSV.
 *
 * Required columns: meetingId, title, description, durationHours, attendees
 *
 * Validations:
 *   • All required columns present
 *   • meetingId non-empty
 *   • title non-empty
 *   • durationHours: numeric, > 0, ≤ 24
 *   • attendees: pipe-separated list, at least one non-empty entry
 *   • Duplicate meetingId
 *
 * description is optional — validated as present in column header but
 * empty description values are accepted without error.
 *
 * @param {string} csvText
 * @returns {ParseResult}
 */
export function parseMeetingsCSV(csvText) {
    const REQUIRED = ['meetingid', 'title', 'description', 'durationhours', 'attendees']

    const { data, fields } = parsePapa(csvText)

    // ── Header validation ────────────────────────────────────────────────────
    const missing = findMissingColumns(fields, REQUIRED)
    if (missing.length > 0) {
        return fatalResult([
            `Missing required column(s): ${missing.join(', ')}`,
            `Columns found in file: ${fields.join(', ') || '(none)'}`,
            `Expected: meetingId, title, description, durationHours, attendees`,
        ])
    }

    const records = []
    const errors = []
    const seenIds = new Set()
    const duplicateIds = []

    data.forEach((row, idx) => {
        const rowNum = idx + 2
        if (isEmptyRow(row)) return

        const get = makeGetter(row, fields)
        const rowErrors = []

        const meetingId = get('meetingId')
        const title = get('title')
        const description = get('description')  // optional — no error if blank
        const durationRaw = get('durationHours')
        const attendeesRaw = get('attendees')

        // Validate meetingId
        if (!meetingId) {
            rowErrors.push(`Row ${rowNum}: meetingId is empty`)
        } else if (seenIds.has(meetingId)) {
            rowErrors.push(`Row ${rowNum}: Duplicate meetingId "${meetingId}"`)
            if (!duplicateIds.includes(meetingId)) duplicateIds.push(meetingId)
        } else {
            seenIds.add(meetingId)
        }

        // Validate title
        if (!title) {
            rowErrors.push(`Row ${rowNum}: title is empty`)
        }

        // Validate durationHours
        const durationHours = parseFloat(durationRaw)
        if (!durationRaw) {
            rowErrors.push(`Row ${rowNum}: durationHours is missing`)
        } else if (isNaN(durationHours)) {
            rowErrors.push(`Row ${rowNum}: durationHours "${durationRaw}" is not a valid number`)
        } else if (durationHours <= 0) {
            rowErrors.push(`Row ${rowNum}: durationHours must be greater than 0 (got ${durationHours})`)
        } else if (durationHours > 24) {
            rowErrors.push(`Row ${rowNum}: durationHours ${durationHours} exceeds 24 — a single meeting cannot exceed one day`)
        }

        // Validate attendees (pipe-separated)
        const attendees = attendeesRaw
            ? attendeesRaw.split('|').map(a => a.trim()).filter(Boolean)
            : []
        if (attendees.length === 0) {
            rowErrors.push(`Row ${rowNum}: attendees is empty — provide at least one employeeId separated by "|"`)
        }

        if (rowErrors.length > 0) {
            errors.push(...rowErrors)
        } else {
            records.push({
                meetingId,
                title,
                description,     // may be empty string — that's fine
                durationHours,
                attendees,       // string[]
            })
        }
    })

    return {
        records,
        errors,
        headerErrors: [],
        meta: {
            totalRows: data.filter(r => !isEmptyRow(r)).length,
            validRows: records.length,
            skippedRows: data.filter(r => !isEmptyRow(r)).length - records.length,
            duplicateIds,
        },
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. parseProjectsCSV
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Parses and validates a Projects CSV.
 *
 * Required columns: projectId, projectName, projectDescription
 *
 * Validations:
 *   • All required columns present
 *   • projectId non-empty
 *   • projectName non-empty (missing project names caught here)
 *   • Duplicate projectId
 *   • projectDescription optional — no error if blank
 *
 * @param {string} csvText
 * @returns {ParseResult}
 */
export function parseProjectsCSV(csvText) {
    const REQUIRED = ['projectid', 'projectname', 'projectdescription']

    const { data, fields } = parsePapa(csvText)

    // ── Header validation ────────────────────────────────────────────────────
    const missing = findMissingColumns(fields, REQUIRED)
    if (missing.length > 0) {
        return fatalResult([
            `Missing required column(s): ${missing.join(', ')}`,
            `Columns found in file: ${fields.join(', ') || '(none)'}`,
            `Expected: projectId, projectName, projectDescription`,
        ])
    }

    const records = []
    const errors = []
    const seenIds = new Set()
    const duplicateIds = []

    data.forEach((row, idx) => {
        const rowNum = idx + 2
        if (isEmptyRow(row)) return

        const get = makeGetter(row, fields)
        const rowErrors = []

        const projectId = get('projectId')
        const projectName = get('projectName')
        const projectDescription = get('projectDescription')  // optional

        // Validate projectId
        if (!projectId) {
            rowErrors.push(`Row ${rowNum}: projectId is empty`)
        } else if (seenIds.has(projectId)) {
            rowErrors.push(`Row ${rowNum}: Duplicate projectId "${projectId}"`)
            if (!duplicateIds.includes(projectId)) duplicateIds.push(projectId)
        } else {
            seenIds.add(projectId)
        }

        // Validate projectName — explicitly catches missing project names
        if (!projectName) {
            rowErrors.push(`Row ${rowNum}: projectName is empty — every project must have a name`)
        }

        if (rowErrors.length > 0) {
            errors.push(...rowErrors)
        } else {
            records.push({
                projectId,
                projectName,
                projectDescription,   // may be empty string — that's fine
            })
        }
    })

    return {
        records,
        errors,
        headerErrors: [],
        meta: {
            totalRows: data.filter(r => !isEmptyRow(r)).length,
            validRows: records.length,
            skippedRows: data.filter(r => !isEmptyRow(r)).length - records.length,
            duplicateIds,
        },
    }
}

// ─────────────────────────────────────────────────────────────────────────────
// Unified dispatcher (optional convenience — used by useDataSources)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Routes to the correct parser function by type string.
 * Used by the generic upload handler in useDataSources.js.
 *
 * @param {'employees'|'meetings'|'projects'} type
 * @param {string} csvText
 * @returns {ParseResult}
 */
export function parseCSV(type, csvText) {
    switch (type) {
        case 'employees': return parseEmployeesCSV(csvText)
        case 'meetings': return parseMeetingsCSV(csvText)
        case 'projects': return parseProjectsCSV(csvText)
        default: throw new Error(`Unknown CSV type: "${type}". Expected: employees | meetings | projects`)
    }
}
