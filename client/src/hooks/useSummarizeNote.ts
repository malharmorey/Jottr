import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { summarizeNote } from '../api/notes';
import { readSummary, writeSummary } from '../lib/summaryCache';
import { track } from '../lib/statistics';
import useAuth from './useAuth';
import { meQuery } from '../lib/login';

export const useSummarizeNote = (noteId: string | null) => {
	const { userId } = useAuth();
	const queryClient = useQueryClient();
	return useQuery({
		queryKey: ['summary', noteId],
		queryFn: noteId
			? async () => {
					try {
						const summary = await summarizeNote(noteId);
						// not for the next user, if this reply comes late
						const isSameUser = queryClient.getQueryData(meQuery.queryKey)?.id === userId;
						if (isSameUser) writeSummary(noteId, summary);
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
