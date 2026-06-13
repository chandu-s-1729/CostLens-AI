/**
 * lib/api.js — CostLens AI API client
 *
 * All money values come as { cents, dollars, display } objects from the backend.
 * Interceptor unwraps the standard { success, data, meta } envelope so callers
 * always receive the `data` payload directly.
 */
import axios from 'axios'

const client = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '/api/v1',
    timeout: 20000,
})

client.interceptors.response.use(
    (res) => res.data,           // unwrap axios envelope — callers get { success, data, meta }
    (err) => {
        const msg = err.response?.data?.error?.message || err.message || 'Unknown error'
        return Promise.reject(new Error(msg))
    }
)

export const api = {
    // ── Cost Calculation Engine ───────────────────────────────────────────
    /** GET /cost/total — org-wide KPIs, leakage summary, top lists */
    getTotalHRCost: (params = {}) => client.get('/cost/total', { params }),
    /** GET /cost/projects — per-project cost + budget variance */
    getCostPerProject: (params = {}) => client.get('/cost/projects', { params }),
    /** GET /cost/meetings — per-meeting cost + attendee breakdown */
    getCostPerMeeting: (params = {}) => client.get('/cost/meetings', { params }),
    /** GET /cost/employees — per-employee meeting cost */
    getCostPerEmployee: (params = {}) => client.get('/cost/employees', { params }),
    /** GET /cost/leakage — detailed leakage report */
    getCostLeakage: (params = {}) => client.get('/cost/leakage', { params }),

    // ── AI Engines ────────────────────────────────────────────────────────
    /**
     * GET /cfo-insights
     * Full CFO analysis: cost overrun risks, team utilisation patterns,
     * project cost trends, resource allocation risks, budget recommendations.
     */
    getCFOInsights: () => client.get('/cfo-insights'),

    /** POST /generate-insights — legacy simple insights */
    generateInsights: (body = {}) => client.post('/generate-insights', body),

    /** POST /attribute-meeting — AI attribution for a single meeting */
    attributeMeeting: (body = {}) => client.post('/attribute-meeting', body),

    // ── Health ────────────────────────────────────────────────────────────
    health: () => client.get('/health'),
}
