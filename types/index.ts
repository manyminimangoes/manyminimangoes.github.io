import type { ScreenshotCategory } from '../lib/ai';

export type { ScreenshotCategory };

export type DigestCadence = '3days' | 'weekly' | 'monthly';

export interface User {
  id: string;
  email: string;
  cadence: DigestCadence;
  last_digest_at: string | null;
  created_at: string;
  pushToken?: string;
}

export interface Screenshot {
  id: string;
  user_id: string;
  image_url: string;
  local_uri?: string;
  captured_at: string;
  category: ScreenshotCategory | 'uncategorized';
  confidence: number;
  summary: string;
  extracted_text: string;
  place_name: string | null;
  is_sensitive: boolean;
  folder_id?: string;
}

export interface Digest {
  id: string;
  user_id: string;
  generated_at: string;
  summary_text: string;
  screenshot_ids: string[];
}

export interface CategoryFolder {
  id: ScreenshotCategory | 'uncategorized';
  label: string;
  emoji: string;
  count: number;
}

export const CATEGORY_META: Record<
  ScreenshotCategory | 'uncategorized',
  { label: string; emoji: string; color: string }
> = {
  restaurant: { label: 'Restaurants', emoji: '🍽️', color: '#FF6B6B' },
  recipe: { label: 'Recipes', emoji: '👨‍🍳', color: '#FFB347' },
  fashion: { label: 'Fashion', emoji: '👗', color: '#DDA0DD' },
  quote: { label: 'Quotes', emoji: '💬', color: '#87CEEB' },
  aesthetic: { label: 'Aesthetic', emoji: '🎨', color: '#98FB98' },
  event: { label: 'Events', emoji: '📅', color: '#F0E68C' },
  other: { label: 'Other', emoji: '📁', color: '#C0C0C0' },
  uncategorized: { label: 'Uncategorized', emoji: '❓', color: '#808080' },
};
