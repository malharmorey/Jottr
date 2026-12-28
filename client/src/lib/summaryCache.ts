import { isRecord } from './guards';

const STORAGE_KEY = 'summaries';

// note id → summary
type Summaries = Record<string, string>;

const readAll = (): Summaries => {
	const summaries: Summaries = {};
	try {
		const saved: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
		if (!isRecord(saved)) return summaries;
		for (const [noteId, summary] of Object.entries(saved)) {
			if (typeof summary === 'string') summaries[noteId] = summary;
		}
	} catch {
		// broken data counts as no data
	}
	return summaries;
};

const writeAll = (map: Summaries) => {
	sessionStorage.setItem(STORAGE_KEY, JSON.stringify(map));
};

export const readSummary = (noteId: string): string | undefined => readAll()[noteId];

export const writeSummary = (noteId: string, summary: string) => {
	const map = readAll();
	map[noteId] = summary;
	writeAll(map);
};

export const removeSummary = (noteId: string) => {
	const map = readAll();
	delete map[noteId];
	writeAll(map);
};

export const clearSummaries = () => {
	sessionStorage.removeItem(STORAGE_KEY);
};
