import { useQueryClient } from '@tanstack/react-query';
import useAiSummaryStore from '../stores/aiSummaryStore';
import useAlertStore from '../stores/alertStore';
import { useSummarizeNote } from '../hooks/useSummarizeNote';
import pic from '../images/astronaut.webp';
import Modal from './Modal';

function AiSummaryModal() {
	const noteId = useAiSummaryStore((state) => state.noteId);
	const close = useAiSummaryStore((state) => state.close);
	const showAlert = useAlertStore((state) => state.showAlert);
	const { data: summary, isFetching, isError, error, refetch } = useSummarizeNote(noteId);
	const queryClient = useQueryClient();

	// On any dismiss: evict an errored summary so reopening regenerates it.
	const handleOpenChange = (isOpen: boolean) => {
		if (!isOpen) {
			if (isError) {
				queryClient.removeQueries({ queryKey: ['summary', noteId] });
			}
			close();
		}
	};

	const copySummary = async () => {
		if (!summary) return;
		try {
			await navigator.clipboard.writeText(summary);
			showAlert('Summary copied to clipboard', 'success');
		} catch {
			showAlert('Could not copy to clipboard', 'danger');
		}
	};

	return (
		<Modal
			open={noteId != null}
			onOpenChange={handleOpenChange}
			title='AI Summary'
			footer={
				<>
					<button
						type='button'
						className='modalBtn modalBtn-secondary'
						onClick={() => void refetch()}
						disabled={isFetching || noteId === null}
					>
						Retry
					</button>
					<button
						type='button'
						className='modalBtn modalBtn-primary'
						onClick={() => {
							void copySummary();
							close();
						}}
						disabled={!summary || isFetching}
					>
						Copy
					</button>
				</>
			}
		>
			{isFetching ? (
				<div className='flex justify-center py-4'>
					<div className='h-8 w-8 animate-spin rounded-full border-4 border-white/30 border-t-white'></div>
				</div>
			) : isError ? (
				<div className='text-center'>
					<p className='font-secondary text-[1.1rem]'>{error.message}</p>
					<img className='mx-auto h-auto w-108 max-w-full' src={pic} alt='' />
				</div>
			) : summary ? (
				<p className='font-secondary text-[1.1rem]'>{summary}</p>
			) : null}
			<p className='mt-4 font-secondary text-[0.8rem] text-white/65'>
				AI can make mistakes. Uses a third-party AI provider.
			</p>
		</Modal>
	);
}

export default AiSummaryModal;
