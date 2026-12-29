import { skipToken, useQuery } from '@tanstack/react-query';
import { summarizeNote } from '../api/notes';
import { readSummary, writeSummary } from '../lib/summaryCache';
import { track } from '../lib/statistics';
import useAuth from './useAuth';

export const useSummarizeNote = (noteId: string | null) => {
	const { token } = useAuth();
	return useQuery({
		queryKey: ['summary', noteId],
		queryFn: noteId
			? async () => {
					try {
						const summary = await summarizeNote(token, noteId);
						writeSummary(noteId, summary);
						track('summary made');
						return summary;
					} catch (error) {
						track('summary failed');
						throw error;
					}
				}
			: skipToken,
		initialData: () => (noteId ? readSummary(noteId) : undefined),
		staleTime: Infinity,
		gcTime: Infinity,
		retry: false,
		meta: { skipGlobalError: true },
	});
};
