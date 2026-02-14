import { getModel } from './geminiClient.js';
import { scrapeGoogleSearch } from '../utils/scrapeDoClient.js';
import { config } from '../config.js';

/**
 * Agent 8: FAANG Interview Questions Provider - Fetches real questions from internet
 */

export async function getFAANGQuestionsData(filters = {}) {
  const company = filters.company && filters.company !== 'All' ? filters.company : null;
  const difficulty = filters.difficulty && filters.difficulty !== 'All' ? filters.difficulty : null;
  const type = filters.type && filters.type !== 'All' ? filters.type : null;

  // If no company selected, return empty
  if (!company) {
    return [];
  }

  // Fetch real questions from internet
  const questions = await fetchRealInterviewQuestions(company, difficulty, type);
  return questions;
}

async function fetchRealInterviewQuestions(company, difficulty, type) {
  const model = getModel();
  
  // Build search queries for different sources
  const queries = [];
  
  // Base query
  let baseQuery = `${company} interview questions`;
  
  if (type) {
    if (type === 'Coding') {
      baseQuery += ' coding leetcode';
    } else if (type === 'System Design') {
      baseQuery += ' system design';
    } else if (type === 'Behavioral') {
      baseQuery += ' behavioral';
    } else if (type === 'Technical') {
      baseQuery += ' technical';
    }
  }
  
  if (difficulty) {
    baseQuery += ` ${difficulty.toLowerCase()}`;
  }

  // Search multiple sources
  queries.push(
    `${baseQuery} site:leetcode.com`,
    `${baseQuery} site:glassdoor.com`,
    `${baseQuery} site:reddit.com/r/cscareerquestions`,
    `${baseQuery} 2024 2025 2026`
  );

  let allSearchResults = [];
  
  // Scrape questions from multiple sources
  if (config.scrapeDoToken) {
    for (const query of queries) {
      try {
        const searchResults = await scrapeGoogleSearch(query, { output: 'markdown' });
        if (searchResults) {
          allSearchResults.push(searchResults);
        }
      } catch (err) {
        console.warn('Failed to scrape interview questions:', err.message);
      }
    }
  }

  const searchContext = allSearchResults.length > 0 
    ? `Real interview questions found from internet:\n${allSearchResults.join('\n\n').slice(0, 8000)}`
    : `No live search results available. Generate realistic ${company} interview questions based on known patterns.`;

  const prompt = `You are an expert at extracting and formatting interview questions. Based on real interview questions found on the internet, extract and format ${company} interview questions.

Company: ${company}
${difficulty ? `Difficulty: ${difficulty}` : ''}
${type ? `Type: ${type}` : ''}

${searchContext}

Extract or generate 10-15 realistic interview questions that ${company} actually asks. For each question, provide:
- company: "${company}"
- type: "Coding" or "Behavioral" or "System Design" or "Technical"
- difficulty: "Easy" or "Medium" or "Hard"
- topic: specific topic (e.g., "Arrays", "Leadership", "Scalability")
- question: The actual interview question
- description: Detailed description (2-3 sentences)
- hints: Array of 2-4 helpful hints
- approach: Solution approach (for technical questions, optional for behavioral)
- timeComplexity: Time complexity (for coding questions, optional)
- spaceComplexity: Space complexity (for coding questions, optional)

IMPORTANT:
- Extract REAL questions from the search results when available
- Questions should be authentic and commonly asked at ${company}
- Include recent questions (2024-2026)
- Vary difficulty levels realistically
- For coding questions, include complexity analysis
- For behavioral questions, relate to ${company}'s values

Return ONLY valid JSON array:
[
  {
    "company": "${company}",
    "type": "Coding",
    "difficulty": "Medium",
    "topic": "Arrays",
    "question": "...",
    "description": "...",
    "hints": ["hint1", "hint2", "hint3"],
    "approach": "...",
    "timeComplexity": "O(n)",
    "spaceComplexity": "O(1)"
  },
  ...
]`;

  const result = await model.generateContent(prompt);
  const text = result.response.text();

  try {
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      console.error('No JSON array found in response');
      return [];
    }
    const questions = JSON.parse(jsonMatch[0]);
    
    // Ensure all questions have the correct company
    return questions.map(q => ({
      ...q,
      company: company,
    }));
  } catch (err) {
    console.error('Failed to parse questions JSON:', err);
    return [];
  }
}
