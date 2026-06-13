/**
 * prompts/classificationPrompt.js
 *
 * Builds the Gemini prompts for meeting-to-project classification.
 *
 * Two functions:
 *   buildSystemPrompt(projectNames) → string   (sent once as system context)
 *   buildUserPrompt(meetings)       → string   (sent per batch)
 *
 * Design principles:
 * - System prompt is static and injects organizational context.
 * - User prompt is dynamic and contains only the meeting data for this batch.
 * - Responses are enforced as strict JSON arrays for reliable parsing.
 * - Attendee roles (not names) are included for context.
 */

/**
 * Builds the system prompt with known project names injected.
 *
 * @param {string[]} projectNames  List of valid project names for this org
 * @returns {string}
 */
function buildSystemPrompt(projectNames) {
    return `You are a meeting classification engine for an HR Cost Intelligence system called CostLens AI.

Your task: classify each meeting to the most relevant project from the list provided.

KNOWN PROJECTS:
${projectNames.map((p) => `  - ${p}`).join("\n")}

KNOWN CATEGORIES:
  - Engineering
  - Product
  - Operations
  - Admin
  - Recruiting
  - Unknown

RULES:
1. Respond ONLY with a valid JSON array. No markdown, no code fences, no prose.
2. Your response must contain exactly one object per meeting in the input.
3. Use the exact project names from KNOWN PROJECTS when assigning.
4. If confidence is below 0.5, set project to null and category to "Unknown".
5. The "rationale" field must be a concise (1-2 sentence) English explanation.
6. Do not infer project from attendee count alone.
7. If the meeting title or description is empty, set confidence below 0.5.

RESPONSE SCHEMA (return exactly this shape per meeting):
[
  {
    "id": "<meeting id from input>",
    "project": "<project name or null>",
    "category": "<category>",
    "confidence": <float between 0.0 and 1.0>,
    "rationale": "<1-2 sentence explanation>"
  }
]`;
}

/**
 * Builds the user prompt for a batch of meetings.
 * Attendee names are NOT included — only anonymized roles.
 *
 * @param {object[]} meetings  Normalized meeting records
 * @returns {string}
 */
function buildUserPrompt(meetings) {
    const meetingData = meetings.map((m) => ({
        id: m.id,
        title: m.title,
        description: m.description || "(no description provided)",
        durationHours: m.durationHours,
        attendeeRoles: m.attendeeRoles || [],
    }));

    return `Classify the following ${meetings.length} meeting(s). Return a JSON array with exactly ${meetings.length} object(s).\n\n${JSON.stringify(meetingData, null, 2)}`;
}

module.exports = { buildSystemPrompt, buildUserPrompt };
