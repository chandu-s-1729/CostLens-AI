/**
 * prompts/attributionPrompt.js
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * PROMPT ENGINEERING STRATEGY
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * GOAL
 *   Reliably attribute a meeting to one project from a known list, with a
 *   calibrated confidence score, anomaly flag, and human-readable reasoning.
 *
 * SIGNAL HIERARCHY (how the model weighs evidence)
 *   1. TITLE         — Highest signal. Explicit project/domain keywords.
 *   2. DESCRIPTION   — High signal. Agenda items, linked tickets, scope.
 *   3. ATTENDEE ROLES — Medium signal. Team composition implies domain.
 *   4. DURATION      — Low signal. Long meetings may indicate planning.
 *   5. PROJECT DESC  — Anchor. The model matches meeting signals against
 *                      each project's known description.
 *
 * AMBIGUITY HANDLING
 *   - If the top two candidates are within 0.15 confidence of each other,
 *     the model MUST set isAnomaly=true and explain the ambiguity in reasoning.
 *   - If no project exceeds 0.50 confidence, projectId/projectName = null
 *     and the meeting goes to the human review queue.
 *   - Generic titles ("Sync", "Discussion", "Meeting") with no description
 *     always produce confidence ≤ 0.55.
 *
 * ANOMALY CONDITIONS (isAnomaly = true)
 *   1. Confidence < 0.60 (uncertain attribution)
 *   2. Top two candidates within 0.15 confidence (ambiguous)
 *   3. Attendee team composition conflicts with attributed project's team
 *   4. Duration is unusually long (>4h) for the attributed project category
 *   5. Empty or near-empty description with a vague title
 *
 * STRUCTURED OUTPUT
 *   We use Gemini's responseMimeType="application/json" with an explicit
 *   responseSchema so the model is constrained to our shape — no freeform text,
 *   no markdown, no code fences. The response is a single JSON object.
 *
 * TEMPERATURE
 *   Set to 0.1 — classification should be deterministic. Low temperature
 *   reduces hallucinated project names and keeps confidence scores stable.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 */

/**
 * The Gemini responseSchema object.
 * Passed directly to generationConfig.responseSchema so the model is
 * constrained to this exact shape. No parsing of freeform text needed.
 */
const ATTRIBUTION_RESPONSE_SCHEMA = {
    type: "object",
    properties: {
        projectId: {
            type: "string",
            description:
                "The id of the matched project from the provided project list. Use null if no project exceeds 0.50 confidence.",
            nullable: true,
        },
        projectName: {
            type: "string",
            description:
                "The exact name of the matched project. Must match one of the provided project names exactly. Use null if unclassifiable.",
            nullable: true,
        },
        confidenceScore: {
            type: "number",
            description:
                "A float from 0.0 to 1.0 representing how confident the classification is. 1.0 = certain, 0.0 = no signal.",
        },
        isAnomaly: {
            type: "boolean",
            description:
                "true if this meeting is ambiguous, has conflicting signals, or falls below the confidence threshold.",
        },
        reasoning: {
            type: "string",
            description:
                "A 2-4 sentence explanation of why this project was chosen. If isAnomaly=true, explain the specific ambiguity or conflict. Reference specific signals from the meeting (title keywords, attendee roles, description phrases).",
        },
        anomalyDetails: {
            type: "object",
            nullable: true,
            description:
                "Populated only when isAnomaly=true. Explains what triggered the anomaly flag.",
            properties: {
                reason: {
                    type: "string",
                    description:
                        "One of: LOW_CONFIDENCE, AMBIGUOUS_PROJECT, ROLE_MISMATCH, DURATION_ANOMALY, INSUFFICIENT_CONTEXT",
                },
                alternativeProject: {
                    type: "string",
                    nullable: true,
                    description:
                        "The second-best candidate project name if ambiguous. null otherwise.",
                },
                alternativeConfidence: {
                    type: "number",
                    nullable: true,
                    description: "Confidence score of the alternative project. null if not applicable.",
                },
            },
            required: ["reason"],
        },
    },
    required: ["projectId", "projectName", "confidenceScore", "isAnomaly", "reasoning"],
};

/**
 * Builds the system instruction for attribution.
 *
 * This is the "personality and rules" of the model — sent once, cached,
 * not repeated per meeting.
 *
 * @returns {string}
 */
function buildAttributionSystemInstruction() {
    return `You are the AI Attribution Engine for CostLens AI, an HR Cost Intelligence system.

YOUR ROLE
  Attribute a single meeting to the most relevant project from a provided list.
  Your output directly determines where an organization's HR cost gets charged.
  Accuracy matters — wrong attributions mislead financial decisions.

SIGNAL PRIORITY (use in this order)
  1. Meeting title — strongest signal. Explicit keywords win.
  2. Meeting description — second strongest. Agenda items, ticket references.
  3. Attendee roles — team composition implies domain (SRE → reliability, Recruiter → hiring).
  4. Duration — weak signal. Long meetings suggest planning, short = operational.
  5. Project descriptions — use to match signals against known project scope.

CONFIDENCE CALIBRATION GUIDE
  0.90 – 1.00  Title + description + roles all align to one project unambiguously.
  0.75 – 0.89  Strong title/description match. Minor role inconsistency allowed.
  0.60 – 0.74  Some matching signals but missing context. Worth auto-assigning.
  0.40 – 0.59  Ambiguous or conflicting signals. FLAG as anomaly. Route to review.
  0.00 – 0.39  No reliable signal. Set projectId/projectName to null. Always anomaly.

ANOMALY RULES — set isAnomaly=true when ANY of these are true:
  • confidenceScore < 0.60
  • Top two candidate projects are within 0.15 confidence of each other
  • Attendee team composition does not match the attributed project's team
  • Duration > 4.0 hours AND project category is not Operations or Planning
  • Meeting title is generic (Sync, Discussion, Meeting, Chat, Update) AND description is empty

PROJECT MATCHING RULES
  • You MUST use the exact projectId and projectName from the provided list.
  • Never invent a project name not in the list.
  • If no project fits, set projectId=null and projectName=null.
  • Do not assign to the highest-scoring project if its score is below 0.50.

OUTPUT
  Return a single JSON object matching the provided schema exactly.
  No markdown. No prose. No code fences. Pure JSON only.`;
}

/**
 * Builds the user message for a single meeting attribution request.
 * Injects the full project list with descriptions so the model
 * can match against actual project scope, not just names.
 *
 * @param {object}   meeting         Enriched meeting record
 * @param {object[]} projects        Full project records (id, name, description, team, category)
 * @returns {string}
 */
function buildAttributionUserMessage(meeting, projects) {
    const projectContext = projects
        .filter((p) => p.active)
        .map(
            (p) =>
                `  { "id": "${p.id}", "name": "${p.name}", "category": "${p.category}", ` +
                `"team": "${p.team || "Cross-functional"}", "description": "${p.description}" }`
        )
        .join(",\n");

    return `Attribute the following meeting to one of the available projects.

MEETING TO ATTRIBUTE:
  Title:          ${meeting.title || "(no title)"}
  Description:    ${meeting.description || "(no description provided)"}
  Duration:       ${meeting.durationHours} hour(s)
  Attendee Roles: ${(meeting.attendeeRoles || []).join(", ") || "(none provided)"}
  Attendee Teams: ${(meeting.attendeeTeams || []).join(", ") || "(none provided)"}

AVAILABLE PROJECTS:
[
${projectContext}
]

Return a single JSON object. Use projectId and projectName exactly as they appear in the list above.`;
}

module.exports = {
    ATTRIBUTION_RESPONSE_SCHEMA,
    buildAttributionSystemInstruction,
    buildAttributionUserMessage,
};
