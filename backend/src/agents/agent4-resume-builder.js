import { generateContent } from './geminiClient.js';

/**
 * Agent 4: Generate a tailored resume with new skills highlighted and an ATS-friendly score.
 * Called only after user has completed all roadmap phases.
 */
export async function buildTailoredResume({
  originalResumeText,
  targetJobTitle,
  newSkillsFromPhases,
  originalSkills,
}) {
  const prompt = `You are an expert resume writer and ATS (Applicant Tracking System) specialist.

**Task:** Rewrite and tailor the following resume for the target job, incorporating the new skills the candidate has learned. Make it ATS-optimized and highlight the newly added skills.

**Target job:** ${targetJobTitle}

**Candidate's original skills (from resume):** ${(originalSkills || []).join(', ') || 'Not listed'}

**New skills to add (candidate has completed learning these):** ${(newSkillsFromPhases || []).join(', ') || 'None'}

**Original resume text:**
---
${(originalResumeText || '').slice(0, 15000)}
---

**Instructions:**
1. Produce a complete, polished resume (full text) tailored for "${targetJobTitle}".
2. Integrate the new skills naturally into experience, skills section, or a "Recent Learning" section.
3. Use clear section headings (e.g. Experience, Education, Skills, Projects) and bullet points. Keep it professional and ATS-friendly (no graphics, standard headings).
4. After the resume, provide a brief list of 3–5 "Key highlights" that make this resume strong for this role.
5. Rate the resume's fit for the target job as an ATS match score from 1–100 (integer), considering keyword match and structure.

Return ONLY valid JSON (no markdown, no code blocks) with this exact structure:
{
  "tailoredResume": "full resume text here with line breaks as \\n",
  "highlights": ["highlight 1", "highlight 2", "highlight 3"],
  "score": 85
}

JSON:`;

  const text = await generateContent(prompt);
  const cleaned = text.replace(/```json?\s*|\s*```/g, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed.tailoredResume && typeof parsed.tailoredResume === 'string') {
      parsed.tailoredResume = parsed.tailoredResume.replace(/\\n/g, '\n');
    }
    return {
      tailoredResume: parsed.tailoredResume || '',
      highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
      score: typeof parsed.score === 'number' ? Math.min(100, Math.max(0, parsed.score)) : 75,
    };
  } catch (e) {
    throw new Error('Failed to generate tailored resume. Please try again.');
  }
}
