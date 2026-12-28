import { skipToken, useQuery } from '@tanstack/react-query';
import { summarizeNote } from '../api/notes';
import { readSummary, writeSummary } from '../lib/summaryCache';
import useAuth from './useAuth';

export const useSummarizeNote = (noteId: string | null) => {
	const { token } = useAuth();
	return useQuery({
		queryKey: ['summary', noteId],
		queryFn: noteId
			? async () => {
					const summary = await summarizeNote(token, noteId);
					writeSummary(noteId, summary);
					return summary;
				}
			: skipToken,
		initialData: () => (noteId ? readSummary(noteId) : undefined),
		staleTime: Infinity,
		gcTime: Infinity,
		retry: false,
		meta: { skipGlobalError: true },
	});
};
