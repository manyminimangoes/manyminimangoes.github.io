import { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Screenshot, ScreenshotCategory, CategoryFolder } from '../types';
import { CATEGORY_META } from '../types';

export function useScreenshots(userId: string | null) {
  const [screenshots, setScreenshots] = useState<Screenshot[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) {
      setScreenshots([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, 'screenshots'),
      where('user_id', '==', userId),
      where('is_sensitive', '==', false),
      orderBy('captured_at', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      })) as Screenshot[];
      setScreenshots(items);
      setLoading(false);
    });

    return unsubscribe;
  }, [userId]);

  const folders: CategoryFolder[] = Object.entries(CATEGORY_META)
    .map(([id, meta]) => ({
      id: id as ScreenshotCategory | 'uncategorized',
      label: meta.label,
      emoji: meta.emoji,
      count: screenshots.filter((s) => s.category === id).length,
    }))
    .filter((f) => f.count > 0);

  const byCategory = (category: string) =>
    screenshots.filter((s) => s.category === category);

  const placedScreenshots = screenshots.filter((s) => s.place_name !== null);

  return { screenshots, folders, byCategory, placedScreenshots, loading };
}
