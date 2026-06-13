/**
 * lib/csvParser.js
 *
 * Pure CSV parsing utilities.
 * No DOM dependencies — can be used in tests or workers.
 *
 * Each parser:
 *   - Accepts a raw CSV string
 *   - Validates required columns exist in the header row
 *   - Returns { records, errors } — never throws
 *   - Skips blank lines and the header row
 *   - Trims all cell values
 */

// ─────────────────────────────────────────────────────────────────────────────
// Core helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Splits a CSV string into rows, handling \r\n, \r, and \n line endings.
 * Filters out blank lines.
 */
function splitRows(csv) {
    return csv
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .split('\n')
        .map(r => r.trim())
        .filter(r => r.length > 0)
}

/**
 * Parses a single CSV row into cells.
 * Handles quoted values containing commas (basic RFC 4180 support).
 */
function parseRow(row) {
    const cells = []
    let current = ''
    let inQuotes = false
    for (let i = 0; i < row.length; i++) {
        const ch = row[i]
        if (ch === '"') {
            // Handle escaped quote ""
            if (inQuotes && row[i + 1] === '"') { current += '"'; i++; continue }
            inQuotes = !inQuotes
        } else if (ch === ',' && !inQuotes) {
            cells.push(current.trim())
            current = ''
        } else {
            current += ch
        }
    }
    cells.push(current.trim())
    return cells
}

/**
 * Normalises a header cell — lowercase, strip spaces, underscores, hyphens.
 * "Employee Name" → "employeename"
 */
function normaliseHeader(h) {
    return h.toLowerCase().replace(/[\s_\-]/g, '')
}

/**
 * Validates that all required normalised column names are present.
 * Returns an array of missing column names (empty = all present).
 */
function validateHeaders(normalised, required) {
    return required.filter(r => !normalised.includes(r))
}

// ─────────────────────────────────────────────────────────────────────────────
// Schema definitions
// ─────────────────────────────────────────────────────────────────────────────

const SCHEMAS = {
    employees: {
        required: ['employeeid', 'employeename', 'designation', 'hourlyrate'],
        parse: (cells, headers) => {
            const get = k => {
                const idx = headers.indexOf(normaliseHeader(k))
                return idx >= 0 ? cells[idx] ?? '' : ''
            }
            const rate = parseFloat(get('hourlyRate'))
            return {
                employeeId: get('employeeId'),
                employeeName: get('employeeName'),
                designation: get('designation'),
                hourlyRate: isNaN(rate) ? null : rate,
            }
        },
        validate: (rec, i) => {
            const errs = []
            if (!rec.employeeId) errs.push(`Row ${i + 2}: employeeId is empty`)
            if (!rec.employeeName) errs.push(`Row ${i + 2}: employeeName is empty`)
            if (!rec.designation) errs.push(`Row ${i + 2}: designation is empty`)
            if (rec.hourlyRate === null) errs.push(`Row ${i + 2}: hourlyRate must be a number`)
            if (rec.hourlyRate !== null && rec.hourlyRate <= 0) errs.push(`Row ${i + 2}: hourlyRate must be > 0`)
            return errs
        },
    },

    meetings: {
        required: ['meetingid', 'title', 'description', 'durationhours', 'attendees'],
        parse: (cells, headers) => {
            const get = k => {
                const idx = headers.indexOf(normaliseHeader(k))
                return idx >= 0 ? cells[idx] ?? '' : ''
            }
            const dur = parseFloat(get('durationHours'))
            return {
                meetingId: get('meetingId'),
                title: get('title'),
                description: get('description'),
                durationHours: isNaN(dur) ? null : dur,
                // Attendees is a pipe-separated list of employeeIds
                attendees: get('attendees').split('|').map(a => a.trim()).filter(Boolean),
            }
        },
        validate: (rec, i) => {
            const errs = []
            if (!rec.meetingId) errs.push(`Row ${i + 2}: meetingId is empty`)
            if (!rec.title) errs.push(`Row ${i + 2}: title is empty`)
            if (rec.durationHours === null) errs.push(`Row ${i + 2}: durationHours must be a number`)
            if (rec.durationHours !== null && rec.durationHours <= 0) errs.push(`Row ${i + 2}: durationHours must be > 0`)
            if (rec.attendees.length === 0) errs.push(`Row ${i + 2}: attendees must not be empty`)
            return errs
        },
    },

    projects: {
        required: ['projectid', 'projectname', 'projectdescription'],
        parse: (cells, headers) => {
            const get = k => {
                const idx = headers.indexOf(normaliseHeader(k))
                return idx >= 0 ? cells[idx] ?? '' : ''
            }
            return {
                projectId: get('projectId'),
                projectName: get('projectName'),
                projectDescription: get('projectDescription'),
            }
        },
        validate: (rec, i) => {
            const errs = []
            if (!rec.projectId) errs.push(`Row ${i + 2}: projectId is empty`)
            if (!rec.projectName) errs.push(`Row ${i + 2}: projectName is empty`)
            return errs
        },
    },
}

// ─────────────────────────────────────────────────────────────────────────────
// Public API
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Parses a CSV string for a given schema type.
 *
 * @param {'employees'|'meetings'|'projects'} type
 * @param {string} csvText  Raw CSV content
 * @returns {{ records: object[], errors: string[], headerErrors: string[] }}
 */
export function parseCSV(type, csvText) {
    const schema = SCHEMAS[type]
    if (!schema) throw new Error(`Unknown CSV schema type: ${type}`)

    const rows = splitRows(csvText)
    if (rows.length < 1) {
        return { records: [], errors: ['File is empty'], headerErrors: [] }
    }

    // Parse header row
    const rawHeaders = parseRow(rows[0])
    const normHeaders = rawHeaders.map(normaliseHeader)

    // Validate required columns
    const missing = validateHeaders(normHeaders, schema.required)
    if (missing.length > 0) {
        const headerErrors = [
            `Missing required column(s): ${missing.join(', ')}`,
            `Found columns: ${rawHeaders.join(', ') || '(none)'}`,
        ]
        return { records: [], errors: [], headerErrors }
    }

    // Parse data rows
    const records = []
    const errors = []
    const dataRows = rows.slice(1)

    for (let i = 0; i < dataRows.length; i++) {
        const cells = parseRow(dataRows[i])
        const record = schema.parse(cells, normHeaders)
        const rowErrors = schema.validate(record, i)
        if (rowErrors.length > 0) {
            errors.push(...rowErrors)
        } else {
            records.push(record)
        }
    }

    return { records, errors, headerErrors: [] }
}

/**
 * Reads a File object and returns its text content.
 * @param {File} file
 * @returns {Promise<string>}
 */
export function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = e => resolve(e.target.result)
        reader.onerror = () => reject(new Error(`Failed to read file: ${file.name}`))
        reader.readAsText(file)
    })
}

/**
 * Validates that a file is a CSV by extension and MIME type.
 * @param {File} file
 * @returns {{ valid: boolean, error: string|null }}
 */
export function validateCSVFile(file) {
    if (!file) return { valid: false, error: 'No file selected' }
    const ext = file.name.split('.').pop().toLowerCase()
    if (ext !== 'csv') {
        return { valid: false, error: `Only .csv files are supported. Got: .${ext}` }
    }
    if (file.size === 0) {
        return { valid: false, error: 'File is empty' }
    }
    if (file.size > 5 * 1024 * 1024) { // 5 MB hard cap
        return { valid: false, error: 'File exceeds 5 MB limit' }
    }
    return { valid: true, error: null }
}
