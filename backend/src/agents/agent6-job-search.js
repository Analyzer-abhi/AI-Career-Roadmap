import { getModel } from './geminiClient.js';
import { scrapeGoogleSearch } from '../utils/scrapeDoClient.js';
import { config } from '../config.js';

const FAANG_COMPANIES = ['Facebook', 'Meta', 'Apple', 'Amazon', 'Netflix', 'Google', 'Microsoft', 'Alphabet'];

/**
 * Agent 6: Search for jobs based on skills and experience
 */
export async function searchJobsAgent({ skills, experience }) {
  const model = getModel();
  
  // Build search queries for different job boards
  const skillsStr = skills.slice(0, 5).join(' OR ');
  const queries = [
    `${skillsStr} ${experience} jobs site:linkedin.com/jobs`,
    `${skillsStr} ${experience} jobs site:indeed.com`,
    `${skillsStr} ${experience} jobs site:glassdoor.com`,
  ];

  let allJobListings = [];
  
  // Scrape job listings from multiple sources
  if (config.scrapeDoToken) {
    for (const query of queries) {
      try {
        const searchResults = await scrapeGoogleSearch(query, { output: 'markdown' });
        if (searchResults) {
          allJobListings.push(searchResults);
        }
      } catch (err) {
        console.warn('Failed to scrape job listings:', err.message);
      }
    }
  }

  const searchContext = allJobListings.length > 0 
    ? `Real job listings found:\n${allJobListings.join('\n\n').slice(0, 5000)}`
    : 'No live search results available. Generate realistic job listings based on the skills and experience.';

  const prompt = `You are a job search assistant. Based on the following user profile and real job listings, extract and format job openings with match scores.

User Skills: ${skills.join(', ')}
User Experience: ${experience}

${searchContext}

Extract or generate 8-12 relevant job listings. For each job, provide:
- title: Job title
- company: Company name
- location: Location (can be "Remote" or city)
- salary: Salary range (if available, otherwise null)
- description: Brief 1-2 sentence description
- postedDate: When posted (e.g. "2 days ago", "1 week ago")
- url: Job posting URL (extract from search results if available, otherwise use realistic job board URLs)
- matchScore: How well this job matches the user's profile (0-100) - be realistic and vary the scores
- matchCriteria: Array of 2-3 reasons why this job matches (e.g., ["React experience required", "3+ years matches your background"])
- isFaang: true if company is FAANG (Facebook/Meta, Apple, Amazon, Netflix, Google, Microsoft), false otherwise

IMPORTANT: 
- Extract real URLs from the search results when available
- Match scores should be realistic (60-95 range, not all high)
- Include specific match criteria based on user's skills
- Prioritize jobs that actually match the user's skills

Return ONLY valid JSON array:
[
  {
    "title": "...",
    "company": "...",
    "location": "...",
    "salary": "..." or null,
    "description": "...",
    "postedDate": "...",
    "url": "https://...",
    "matchScore": 85,
    "matchCriteria": ["reason1", "reason2"],
    "isFaang": false
  },
  ...
]`;

  const result = await model.generateContent(prompt);
  const text = result.response.text();

  try {
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      throw new Error('No JSON array found in Gemini response');
    }
    const jobs = JSON.parse(jsonMatch[0]);
    
    // Ensure isFaang is set correctly and URLs are valid
    return jobs.map(job => ({
      ...job,
      isFaang: FAANG_COMPANIES.some(faang => 
        job.company.toLowerCase().includes(faang.toLowerCase())
      ),
      url: job.url || generateJobSearchUrl(job.title, job.company),
      matchCriteria: job.matchCriteria || [],
    }));
  } catch (err) {
    console.error('Failed to parse jobs JSON:', err.message);
    // Return fallback jobs
    return generateFallbackJobs(skills, experience);
  }
}

function generateJobSearchUrl(title, company) {
  const query = encodeURIComponent(`${title} ${company}`);
  return `https://www.linkedin.com/jobs/search/?keywords=${query}`;
}

function generateFallbackJobs(skills, experience) {
  const topSkills = skills.slice(0, 3);
  
  const sampleJobs = [
    {
      title: `${topSkills[0]} Developer`,
      company: 'Tech Corp',
      location: 'Remote',
      salary: '$80k - $120k',
      description: `Looking for a talented developer with ${topSkills[0]} experience to join our team.`,
      postedDate: '3 days ago',
      url: `https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(topSkills[0])}`,
      matchScore: 75,
      matchCriteria: [`${topSkills[0]} expertise required`, `${experience} experience level`],
      isFaang: false,
    },
    {
      title: 'Full Stack Developer',
      company: 'Startup Inc',
      location: 'San Francisco, CA',
      salary: '$90k - $130k',
      description: 'Build amazing products with modern tech stack.',
      postedDate: '1 week ago',
      url: 'https://www.linkedin.com/jobs/search/?keywords=full%20stack%20developer',
      matchScore: 80,
      matchCriteria: ['Multiple skills match', 'Experience level fits'],
      isFaang: false,
    },
  ];
  
  return sampleJobs;
}
