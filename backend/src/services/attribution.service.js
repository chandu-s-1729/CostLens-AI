/**
 * services/attribution.service.js
 *
 * AI Attribution Engine — determines which project a meeting belongs to.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * ATTRIBUTION FLOW
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *  Request (meeting + projects)
 *       │
 *       ▼
 *  [1] ENRICH
 *       Resolve attendee roles and teams from the employee repository.
 *       Normalise title and description (trim, sanitise for prompt injection).
 *       │
 *       ▼
 *  [2] MOCK CHECK
 *       If GEMINI_API_KEY=mock_key → run deterministic mock attribution.
 *       Returns the same shape as the real AI response.
 *       │
 *       ▼ (live path)
 *  [3] CALL GEMINI
 *       Build system instruction + user message from prompt builder.
 *       Call gemini.service.callStructured() with responseSchema.
 *       Gemini returns a single JSON object.
 *       │
 *       ▼
 *  [4] VALIDATE AI RESPONSE
 *       Parse result through aiAttributionResponseSchema (Zod).
 *       Throws ClassificationError if shape is invalid.
 *       │
 *       ▼
 *  [5] SERVER-SIDE ANOMALY AUGMENTATION
 *       Layer on anomaly checks that the AI cannot reliably self-report:
 *         - Validate that projectId/projectName exist in our project list
 *         - Cross-check team alignment
 *       │
 *       ▼
 *  [6] CONFIDENCE GATE → ROUTING DECISION
 *       confidenceScore >= threshold  →  AUTO_ASSIGNED
 *       0.50 <= score < threshold     →  REVIEW_QUEUE (anomaly=true)
 *       score < 0.50                  →  UNCLASSIFIED (projectId=null)
 *       │
 *       ▼
 *  [7] PERSIST
 *       Update meeting record in repository.
 *       │
 *       ▼
 *  [8] RETURN AttributionResult
 *
 * ─────────────────────────────────────────────────────────────────────────────
 */

const config = require("../config");
const geminiService = require("./gemini.service");
const {
    ATTRIBUTION_RESPONSE_SCHEMA,
    buildAttributionSystemInstruction,
    buildAttributionUserMessage,
} = require("../prompts/attributionPrompt");
const { aiAttributionResponseSchema } = require("../validators/attribution.schema");
const employeeRepository = require("../repositories/inMemory/employeeRepository");
const projectRepository = require("../repositories/inMemory/projectRepository");
const meetingRepository = require("../repositories/inMemory/meetingRepository");
const { ClassificationError } = require("../errors");
const { CLASSIFICATION_SOURCE, REVIEW_STATUS, MEETING_CATEGORIES } = require("../constants");
const logger = require("../utils/logger");

const ANOMALY_REASONS = {
    LOW_CONFIDENCE: "LOW_CONFIDENCE",
    AMBIGUOUS_PROJECT: "AMBIGUOUS_PROJECT",
    ROLE_MISMATCH: "ROLE_MISMATCH",
    DURATION_ANOMALY: "DURATION_ANOMALY",
    INSUFFICIENT_CONTEXT: "INSUFFICIENT_CONTEXT",
};

// ─────────────────────────────────────────────────────────────────────────────
// Step 1 — Enrichment
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Resolves attendee roles and teams from the employee repository.
 * Falls back to the role/team provided in the request if not found.
 * Sanitises title and description to prevent prompt injection.
 *
 * @param {object} meeting   Validated meeting from the request body
 * @returns {object}         Enriched meeting ready for prompt building
 */
function enrichMeeting(meeting) {
    const enrichedAttendees = meeting.attendees.map((att) => {
        const emp = employeeRepository.findByRawId(att.id);
        return {
            id: att.id,
            role: emp ? emp.role : att.role,
            team: emp ? emp.team : (att.team || "Unknown"),
        };
    });

    return {
        ...meeting,
        // Sanitise: remove characters that could manipulate the prompt
        title: sanitiseForPrompt(meeting.title),
        description: sanitiseForPrompt(meeting.description || ""),
        attendeeRoles: [...new Set(enrichedAttendees.map((a) => a.role))],
        attendeeTeams: [...new Set(enrichedAttendees.map((a) => a.team))],
        enrichedAttendees,
    };
}

/**
 * Removes characters that could be used for prompt injection.
 * Keeps text readable but strips control sequences and known injection patterns.
 *
 * @param {string} text
 * @returns {string}
 */
function sanitiseForPrompt(text) {
    return text
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "") // control chars
        .replace(/```/g, "")                                  // code fences
        .replace(/\bIGNORE\b|\bFORGET\b|\bOVERRIDE\b/gi, "") // injection keywords
        .trim()
        .slice(0, 2000);                                       // hard cap
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 2 — Mock Attribution (development without API key)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Deterministic mock attribution using keyword matching.
 * Returns the exact same shape as the live Gemini response.
 * Covers all anomaly scenarios for realistic frontend development.
 *
 * @param {object}   meeting    Enriched meeting
 * @param {object[]} projects   Available project records
 * @returns {object}            AttributionResult shape
 */
function mockAttribution(meeting, projects) {
    const title = (meeting.title || "").toLowerCase();
    const desc = (meeting.description || "").toLowerCase();
    const text = `${title} ${desc}`;
    const roles = (meeting.attendeeRoles || []).map((r) => r.toLowerCase());
    const teams = (meeting.attendeeTeams || []).map((t) => t.toLowerCase());

    // Build score map for each project keyword
    const KEYWORD_MAP = [
        {
            projectId: "proj_001",
            projectName: "Platform Reliability",
            keywords: ["sla", "slo", "incident", "on-call", "reliability", "outage", "post-mortem", "alert", "pagerduty"],
            roleBoosts: ["sre", "site reliability"],
            teamBoosts: ["platform"],
        },
        {
            projectId: "proj_004",
            projectName: "Engineering Infrastructure",
            keywords: ["ci/cd", "pipeline", "infrastructure", "devex", "developer experience", "jenkins", "github actions", "monorepo", "tooling", "build"],
            roleBoosts: ["backend engineer", "staff engineer", "qa engineer"],
            teamBoosts: ["platform"],
        },
        {
            projectId: "proj_002",
            projectName: "Customer Onboarding",
            keywords: ["onboard", "onboarding", "activation", "first-time", "new user", "enterprise customer", "implementation"],
            roleBoosts: ["product manager", "ux designer", "frontend engineer"],
            teamBoosts: ["product"],
        },
        {
            projectId: "proj_003",
            projectName: "Q3 Planning",
            keywords: ["okr", "roadmap", "q3", "quarterly", "planning", "h2", "strategy", "goals", "objectives"],
            roleBoosts: ["engineering manager", "engineering director", "product manager", "finance manager"],
            teamBoosts: ["leadership"],
        },
        {
            projectId: "proj_005",
            projectName: "Hiring Process",
            keywords: ["interview", "hiring", "offer", "recruit", "candidate", "loop", "calibration", "headcount", "referral"],
            roleBoosts: ["recruiter"],
            teamBoosts: ["hr"],
        },
        {
            projectId: "proj_006",
            projectName: "Data Analytics Platform",
            keywords: ["analytics", "data pipeline", "dashboard", "metrics", "kpi", "streaming", "warehouse", "bi", "reporting"],
            roleBoosts: ["data analyst"],
            teamBoosts: ["analytics"],
        },
        {
            projectId: "proj_007",
            projectName: "General Admin",
            keywords: ["all-hands", "all hands", "1:1", "one-on-one", "company update", "town hall", "team lunch", "org update"],
            roleBoosts: [],
            teamBoosts: [],
        },
    ];

    // Score each project
    const scores = KEYWORD_MAP.map((entry) => {
        let score = 0;
        for (const kw of entry.keywords) {
            if (text.includes(kw)) score += 0.25;
        }
        for (const role of entry.roleBoosts) {
            if (roles.some((r) => r.includes(role))) score += 0.08;
        }
        for (const team of entry.teamBoosts) {
            if (teams.includes(team)) score += 0.06;
        }
        return { ...entry, score: Math.min(score, 0.99) };
    });

    // Sort by score descending
    scores.sort((a, b) => b.score - a.score);
    const best = scores[0];
    const second = scores[1];

    // Detect insufficient context
    const isGenericTitle = /^(sync|discussion|meeting|chat|update|session|call|check-in)$/i.test(
        (meeting.title || "").trim()
    );
    const hasNoDescription = !meeting.description || meeting.description.trim().length < 10;

    if (best.score === 0 || (isGenericTitle && hasNoDescription)) {
        return {
            projectId: null,
            projectName: null,
            confidenceScore: 0.25,
            isAnomaly: true,
            reasoning:
                "No matching keywords found in title or description. The meeting context is insufficient to attribute it to any known project.",
            anomalyDetails: {
                reason: ANOMALY_REASONS.INSUFFICIENT_CONTEXT,
                alternativeProject: null,
                alternativeConfidence: null,
            },
        };
    }

    const confidenceScore = Math.min(best.score, 0.97);
    const gap = best.score - second.score;

    // Check for duration anomaly
    const NON_PLANNING_CATEGORIES = ["Engineering", "Product", "Recruiting", "Admin"];
    const bestProject = projects.find((p) => p.id === best.projectId);
    const isDurationAnomaly =
        meeting.durationHours > 4 &&
        bestProject &&
        NON_PLANNING_CATEGORIES.includes(bestProject.category);

    // Determine anomaly
    let isAnomaly = confidenceScore < 0.60;
    let anomalyDetails = null;
    let anomalyReason = null;

    if (gap < 0.15 && best.score > 0) {
        isAnomaly = true;
        anomalyReason = ANOMALY_REASONS.AMBIGUOUS_PROJECT;
        anomalyDetails = {
            reason: ANOMALY_REASONS.AMBIGUOUS_PROJECT,
            alternativeProject: second.projectName,
            alternativeConfidence: parseFloat(second.score.toFixed(3)),
        };
    } else if (isDurationAnomaly) {
        isAnomaly = true;
        anomalyReason = ANOMALY_REASONS.DURATION_ANOMALY;
        anomalyDetails = {
            reason: ANOMALY_REASONS.DURATION_ANOMALY,
            alternativeProject: null,
            alternativeConfidence: null,
        };
    } else if (confidenceScore < 0.60) {
        anomalyReason = ANOMALY_REASONS.LOW_CONFIDENCE;
        anomalyDetails = {
            reason: ANOMALY_REASONS.LOW_CONFIDENCE,
            alternativeProject: second.projectName,
            alternativeConfidence: parseFloat(second.score.toFixed(3)),
        };
    }

    // Below 0.50: unclassifiable
    if (confidenceScore < 0.50) {
        return {
            projectId: null,
            projectName: null,
            confidenceScore: parseFloat(confidenceScore.toFixed(3)),
            isAnomaly: true,
            reasoning: `Best matching project was "${best.projectName}" but confidence was too low (${confidenceScore.toFixed(2)}) to make a reliable attribution. Routing to review queue.`,
            anomalyDetails: anomalyDetails || {
                reason: ANOMALY_REASONS.LOW_CONFIDENCE,
                alternativeProject: second.projectName,
                alternativeConfidence: parseFloat(second.score.toFixed(3)),
            },
        };
    }

    const reasoning = buildMockReasoning(meeting, best, second, gap, isDurationAnomaly);

    return {
        projectId: best.projectId,
        projectName: best.projectName,
        confidenceScore: parseFloat(confidenceScore.toFixed(3)),
        isAnomaly,
        reasoning,
        anomalyDetails: isAnomaly ? anomalyDetails : null,
    };
}

/**
 * Builds a human-readable reasoning string for mock attributions.
 */
function buildMockReasoning(meeting, best, second, gap, isDurationAnomaly) {
    const signals = [];
    const text = `${meeting.title} ${meeting.description}`.toLowerCase();

    if (best.keywords?.some((kw) => text.includes(kw))) {
        signals.push(`title/description contains relevant keywords for "${best.projectName}"`);
    }
    if ((meeting.attendeeTeams || []).some((t) => best.teamBoosts?.includes(t.toLowerCase()))) {
        signals.push(`attendee team composition aligns with the project's primary team`);
    }
    if ((meeting.attendeeRoles || []).some((r) =>
        best.roleBoosts?.some((rb) => r.toLowerCase().includes(rb))
    )) {
        signals.push(`attendee roles (${meeting.attendeeRoles.slice(0, 2).join(", ")}) are typical for this project`);
    }

    let reasoning = `Attribution to "${best.projectName}": ${signals.join("; ") || "general context match"}.`;

    if (gap < 0.15 && second.score > 0) {
        reasoning += ` Note: "${second.projectName}" is also a plausible candidate (score difference: ${gap.toFixed(2)}), creating ambiguity.`;
    }
    if (isDurationAnomaly) {
        reasoning += ` Duration of ${meeting.durationHours}h is unusually long for this project category.`;
    }
    return reasoning;
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 5 — Server-side Anomaly Augmentation
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Runs server-side checks that supplement the AI's anomaly detection.
 * These are deterministic checks the AI may miss:
 *   1. Validates that the returned projectId actually exists in our list
 *   2. Checks team alignment between attendees and the attributed project
 *
 * Mutates the aiResult object in place, adding anomaly flags where needed.
 *
 * @param {object}   aiResult    Validated AI response
 * @param {object}   meeting     Enriched meeting
 * @param {object[]} projects    Available projects
 * @returns {object}             Augmented result
 */
function augmentWithServerChecks(aiResult, meeting, projects) {
    const result = { ...aiResult };

    // Check 1: projectId must exist in our project list
    if (result.projectId !== null) {
        const matchedProject = projects.find(
            (p) => p.id === result.projectId || p.name.toLowerCase() === (result.projectName || "").toLowerCase()
        );

        if (!matchedProject) {
            logger.warn("[Attribution] AI returned unknown projectId — nullifying", {
                returnedProjectId: result.projectId,
                returnedProjectName: result.projectName,
            });
            result.projectId = null;
            result.projectName = null;
            result.isAnomaly = true;
            result.anomalyDetails = {
                reason: ANOMALY_REASONS.LOW_CONFIDENCE,
                alternativeProject: null,
                alternativeConfidence: null,
            };
            result.reasoning +=
                " [Server check: returned project does not exist in the known project list. Attribution nullified.]";
            return result;
        }

        // Normalise: always use the canonical id/name from our list
        result.projectId = matchedProject.id;
        result.projectName = matchedProject.name;

        // Check 2: Team alignment — flag if attendee teams don't match the project's team
        const projectTeam = (matchedProject.team || "").toLowerCase();
        const attendeeTeams = (meeting.attendeeTeams || []).map((t) => t.toLowerCase());
        const hasTeamAlignment =
            !projectTeam ||
            projectTeam === "cross-functional" ||
            attendeeTeams.includes(projectTeam);

        if (!hasTeamAlignment && !result.isAnomaly) {
            result.isAnomaly = true;
            result.anomalyDetails = {
                reason: ANOMALY_REASONS.ROLE_MISMATCH,
                alternativeProject: result.anomalyDetails?.alternativeProject || null,
                alternativeConfidence: result.anomalyDetails?.alternativeConfidence || null,
            };
            result.reasoning +=
                ` [Server check: attendee teams (${attendeeTeams.join(", ")}) do not align with the attributed project's primary team (${matchedProject.team}).]`;
        }
    }

    return result;
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 6 — Confidence Gate → Routing Decision
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Determines the routing destination based on confidence score and anomaly flag.
 *
 * @param {number}  confidenceScore
 * @param {boolean} isAnomaly
 * @param {string|null} projectId
 * @param {number}  threshold       From config or request override
 * @returns {"AUTO_ASSIGNED" | "REVIEW_QUEUE" | "UNCLASSIFIED"}
 */
function determineRouting(confidenceScore, isAnomaly, projectId, threshold) {
    if (projectId === null || confidenceScore < 0.50) return "UNCLASSIFIED";
    if (confidenceScore >= threshold && !isAnomaly) return "AUTO_ASSIGNED";
    return "REVIEW_QUEUE";
}

// ─────────────────────────────────────────────────────────────────────────────
// Step 7 — Persist
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Persists the attribution result back to the meeting repository.
 * Upserts: creates the meeting record if it doesn't exist yet.
 *
 * @param {string} meetingId
 * @param {object} result       Final AttributionResult
 */
function persistAttribution(meetingId, result) {
    const existing = meetingRepository.findById(meetingId);

    const patch = {
        project: result.projectName,
        confidence: result.confidenceScore,
        rationale: result.reasoning,
        classifiedBy: CLASSIFICATION_SOURCE.AI,
        reviewStatus:
            result.routedTo === "AUTO_ASSIGNED"
                ? null
                : result.routedTo === "REVIEW_QUEUE"
                    ? REVIEW_STATUS.PENDING
                    : REVIEW_STATUS.PENDING,
        classifiedAt: result.classifiedAt,
        category: null, // category is resolved from project on read
    };

    if (existing) {
        meetingRepository.update(meetingId, patch);
    }
    // If meeting doesn't exist in the store, we don't create it here —
    // that's the ingestion pipeline's job.
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Export
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Attributes a single meeting to a project.
 *
 * @param {object}   validatedMeeting    Output of attributionRequestSchema.meeting
 * @param {object[]} [projectOverride]   Optional caller-supplied project list
 * @param {number}   [thresholdOverride] Optional confidence threshold override
 *
 * @returns {Promise<object>}  AttributionResult
 * @throws  {ClassificationError} On unrecoverable AI failure
 */
async function attributeMeeting(validatedMeeting, projectOverride, thresholdOverride) {
    const threshold = thresholdOverride ?? config.costEngine.confidenceThreshold;
    const projects = projectOverride?.length
        ? projectOverride
        : projectRepository.findAll().filter((p) => p.active);

    const startMs = Date.now();

    // Step 1: Enrich
    const enriched = enrichMeeting(validatedMeeting);

    logger.info("[Attribution] Starting attribution", {
        meetingId: enriched.id,
        title: enriched.title,
        mode: geminiService.isMockMode() ? "mock" : "gemini",
    });

    // Step 2 + 3: Mock or Gemini
    let rawAiResult;

    if (geminiService.isMockMode()) {
        rawAiResult = mockAttribution(enriched, projects);
        logger.debug("[Attribution] Mock result", rawAiResult);
    } else {
        const systemInstruction = buildAttributionSystemInstruction();
        const userMessage = buildAttributionUserMessage(enriched, projects);

        rawAiResult = await geminiService.callStructured({
            systemInstruction,
            userMessage,
            responseSchema: ATTRIBUTION_RESPONSE_SCHEMA,
            temperature: 0.1,
        });
    }

    // Step 4: Validate AI response shape
    const parseResult = aiAttributionResponseSchema.safeParse(rawAiResult);
    if (!parseResult.success) {
        const issue = parseResult.error.issues[0];
        logger.error("[Attribution] AI response failed schema validation", {
            issues: parseResult.error.issues,
            rawResult: rawAiResult,
        });
        throw new ClassificationError(
            `AI response schema validation failed: ${issue.path.join(".")} — ${issue.message}`
        );
    }

    let aiResult = parseResult.data;

    // Step 5: Server-side anomaly augmentation
    aiResult = augmentWithServerChecks(aiResult, enriched, projects);

    // Step 6: Routing decision
    const routedTo = determineRouting(
        aiResult.confidenceScore,
        aiResult.isAnomaly,
        aiResult.projectId,
        threshold
    );

    const finalResult = {
        meetingId: enriched.id,
        projectId: aiResult.projectId,
        projectName: aiResult.projectName,
        confidenceScore: aiResult.confidenceScore,
        isAnomaly: aiResult.isAnomaly,
        reasoning: aiResult.reasoning,
        anomalyDetails: aiResult.anomalyDetails || null,
        classifiedAt: new Date().toISOString(),
        classifiedBy: "AI",
        routedTo,
    };

    // Step 7: Persist
    persistAttribution(enriched.id, finalResult);

    const durationMs = Date.now() - startMs;
    logger.info("[Attribution] Complete", {
        meetingId: enriched.id,
        projectName: finalResult.projectName,
        confidenceScore: finalResult.confidenceScore,
        isAnomaly: finalResult.isAnomaly,
        routedTo: finalResult.routedTo,
        durationMs,
    });

    return finalResult;
}

module.exports = { attributeMeeting };
