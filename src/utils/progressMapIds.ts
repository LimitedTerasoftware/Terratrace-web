// Survey-id lists for the progress-map pages can run into thousands of ids,
// which overflows URL / request-header limits ("URL too long" / 414 / 431).
// Instead of putting the ids in the query string we stash them in
// localStorage (shared with the new tab) and pass only a short key.

const STORAGE_PREFIX = 'progressMapIds:';
const TTL_MS = 7 * 24 * 60 * 60 * 1000; // keep a week so refresh/bookmarks work

export interface ProgressMapIds {
  surveyIds: number[];
  ofcSurveyIds?: number[];
}

interface StoredEntry extends ProgressMapIds {
  savedAt: number;
}

const cleanupExpired = () => {
  try {
    const now = Date.now();
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(STORAGE_PREFIX)) continue;
      try {
        const entry = JSON.parse(localStorage.getItem(key) || '{}');
        if (!entry.savedAt || now - entry.savedAt > TTL_MS) {
          localStorage.removeItem(key);
        }
      } catch {
        localStorage.removeItem(key);
      }
    }
  } catch {
    /* ignore storage errors */
  }
};

/** Saves the ids and returns a short key to put in the URL (`?ids_key=`). */
export const saveProgressMapIds = (data: ProgressMapIds): string | null => {
  cleanupExpired();
  const key = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const entry: StoredEntry = { ...data, savedAt: Date.now() };
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry));
    return key;
  } catch {
    return null; // storage full / disabled — caller falls back to query string
  }
};

export const loadProgressMapIds = (
  key: string | null,
): ProgressMapIds | null => {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as StoredEntry;
    return {
      surveyIds: Array.isArray(entry.surveyIds) ? entry.surveyIds : [],
      ofcSurveyIds: Array.isArray(entry.ofcSurveyIds) ? entry.ofcSurveyIds : [],
    };
  } catch {
    return null;
  }
};

/**
 * Adds the survey ids to `params`: as a short `ids_key` when possible,
 * otherwise (storage unavailable) as the old comma-separated params.
 */
export const setProgressMapIdParams = (
  params: URLSearchParams,
  data: ProgressMapIds,
) => {
  const key = saveProgressMapIds(data);
  if (key) {
    params.set('ids_key', key);
    return;
  }
  params.set('survey_ids', data.surveyIds.join(','));
  if (data.ofcSurveyIds && data.ofcSurveyIds.length > 0) {
    params.set('ofc_survey_ids', data.ofcSurveyIds.join(','));
  }
};

export const chunkArray = <T,>(items: T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
};

/** Max ids per API request, keeps each GET query string well under limits. */
export const SURVEY_ID_BATCH_SIZE = 200;
