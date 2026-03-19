const CLAUDE_API_KEY = process.env.EXPO_PUBLIC_CLAUDE_API_KEY ?? '';
const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';

export type ScreenshotCategory =
  | 'restaurant'
  | 'recipe'
  | 'fashion'
  | 'quote'
  | 'aesthetic'
  | 'event'
  | 'other';

export interface CategorizationResult {
  category: ScreenshotCategory;
  confidence: number;
  summary: string;
  extracted_text: string;
  place_name: string | null;
  is_sensitive: boolean;
}

export async function categorizeScreenshot(
  base64Image: string
): Promise<CategorizationResult> {
  const prompt = `Analyze this screenshot. Return JSON with: category (one of: restaurant, recipe, fashion, quote, aesthetic, event, other), confidence (0-1), summary (one sentence describing what this is), extracted_text (any readable text), place_name (if it's a location, otherwise null), and is_sensitive (true if it contains passwords, financial info, or private data). Return only valid JSON, no markdown.`;

  const response = await fetch(CLAUDE_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': CLAUDE_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-opus-4-6',
      max_tokens: 512,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: 'image/jpeg',
                data: base64Image,
              },
            },
            { type: 'text', text: prompt },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Claude API error: ${response.status}`);
  }

  const data = await response.json();
  const text = data.content[0]?.text ?? '{}';
  return JSON.parse(text) as CategorizationResult;
}

export async function generateDigestSummary(params: {
  totalScreenshots: number;
  breakdown: Record<string, number>;
  highlights: Array<{ category: string; summary: string }>;
  actionableItems: Array<{ category: string; summary: string }>;
  userName?: string;
}): Promise<string> {
  const prompt = `You are writing a warm, slightly witty digest for ${params.userName ?? 'a friend'} — like a friend recapping their week of saved screenshots.

Here's what they saved:
- Total screenshots: ${params.totalScreenshots}
- Breakdown by category: ${JSON.stringify(params.breakdown)}
- Highlights (saved multiple times or high confidence): ${JSON.stringify(params.highlights)}
- Actionable items (restaurants not visited, recipes not cooked): ${JSON.stringify(params.actionableItems)}

Write a short personal summary in 3-4 paragraphs. Be warm, slightly witty, personal. Include the total saved, mention the top categories, call out 2-3 interesting highlights, and gently nudge them toward any actionable items. Do NOT use bullet points — write it as flowing prose, like a friend texting you.`;

  const response = await fetch(CLAUDE_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': CLAUDE_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-opus-4-6',
      max_tokens: 600,
      messages: [{ role: 'user', content: prompt }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Claude API error: ${response.status}`);
  }

  const data = await response.json();
  return data.content[0]?.text ?? '';
}
