const WISHES_STORAGE_KEY = 'christmas_tree_wishes';

export interface StoredWish {
  text: string;
  createdAt: string;
}

export const getSavedWishes = (): StoredWish[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WISHES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const saveWish = async (wishText: string): Promise<void> => {
  if (typeof window === 'undefined') return;
  try {
    const existing = getSavedWishes();
    const updated: StoredWish[] = [
      ...existing,
      { text: wishText, createdAt: new Date().toISOString() },
    ];
    window.localStorage.setItem(WISHES_STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Failed to save wish locally', err);
  }
};
