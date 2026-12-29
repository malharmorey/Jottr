import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import AiSummaryModal from '../Components/AiSummaryModal';
import AlertToaster from '../Components/AlertToaster';
import useAiSummaryStore from '../stores/aiSummaryStore';
import { isRecord } from '../lib/guards';
import { writeSummary } from '../lib/summaryCache';
import { renderWithProviders, login } from './renderWithProviders';
import { jsonReply, mockFetch } from './mockFetch';

const openSummary = (noteId = 'n1') => act(() => useAiSummaryStore.getState().open(noteId));

describe('AiSummaryModal', () => {
	it('fetches and shows the summary, caching it in sessionStorage', async () => {
		login('Alice');
		mockFetch({ success: true, summary: 'Milk, eggs and a reminder.' });
		renderWithProviders(<AiSummaryModal />);
		openSummary('n1');

		expect(await screen.findByText('Milk, eggs and a reminder.')).toBeInTheDocument();
		const cached: unknown = JSON.parse(sessionStorage.getItem('summaries') ?? 'null');
		if (!isRecord(cached)) throw new Error('There are no saved summaries');
		expect(cached.n1).toBe('Milk, eggs and a reminder.');
	});

	it('reads a cached summary without calling the API', async () => {
		login('Alice');
		writeSummary('n1', 'A previously cached summary');
		const fetchSpy = mockFetch({ success: true, summary: 'should not be used' });
		renderWithProviders(<AiSummaryModal />);
		openSummary('n1');

		expect(await screen.findByText('A previously cached summary')).toBeInTheDocument();
		expect(fetchSpy).not.toHaveBeenCalled();
	});

	it('shows the error message when the summary fails', async () => {
		login('Alice');
		mockFetch({ success: false, message: 'Could not generate a summary, please try again' }, false);
		renderWithProviders(<AiSummaryModal />);
		openSummary('n1');

		expect(await screen.findByText(/could not generate a summary/i)).toBeInTheDocument();
	});

	it('retries after a failure and then shows the summary', async () => {
		login('Alice');
		vi.spyOn(globalThis, 'fetch')
			.mockResolvedValueOnce(jsonReply({ success: false, message: 'Temporary failure' }, false))
			.mockResolvedValueOnce(jsonReply({ success: true, summary: 'A fresh summary' }));
		const user = userEvent.setup();
		renderWithProviders(<AiSummaryModal />);
		openSummary('n1');

		await screen.findByText(/temporary failure/i);
		await user.click(screen.getByRole('button', { name: /retry/i }));
		expect(await screen.findByText('A fresh summary')).toBeInTheDocument();
	});

	it('copies the summary to the clipboard', async () => {
		login('Alice');
		mockFetch({ success: true, summary: 'Copy me' });
		const user = userEvent.setup();
		// override AFTER setup() — user-event installs its own clipboard stub
		const writeText = vi.fn<Clipboard['writeText']>().mockResolvedValue();
		Object.defineProperty(navigator, 'clipboard', {
			value: { writeText },
			configurable: true,
		});
		renderWithProviders(
			<>
				<AlertToaster />
				<AiSummaryModal />
			</>
		);
		openSummary('n1');

		await screen.findByText('Copy me');
		await user.click(screen.getByRole('button', { name: /copy/i }));
		await waitFor(() => expect(writeText).toHaveBeenCalledWith('Copy me'));
	});

	const notice = 'AI can make mistakes. Uses a third-party AI provider.';

	it('shows the AI notice while the summary loads and after it', async () => {
		login('Alice');
		const { promise, resolve: answer } = Promise.withResolvers<Response>();
		vi.spyOn(globalThis, 'fetch').mockReturnValue(promise);
		renderWithProviders(<AiSummaryModal />);
		openSummary('n1');
		expect(await screen.findByText(notice)).toBeInTheDocument();

		answer(jsonReply({ success: true, summary: 'A short summary' }));
		await screen.findByText('A short summary');
		expect(screen.getByText(notice)).toBeInTheDocument();
	});

	it('shows the AI notice with an error', async () => {
		login('Alice');
		mockFetch({ success: false, message: 'Temporary failure' }, false);
		renderWithProviders(<AiSummaryModal />);
		openSummary('n1');

		await screen.findByText(/temporary failure/i);
		expect(screen.getByText(notice)).toBeInTheDocument();
	});

	it('has no active Retry button while the window closes', async () => {
		login('Alice');
		mockFetch({ success: false, message: 'Temporary failure' }, false);
		// with an animation, the window stays on the screen for a moment after it closes
		const style = document.createElement('style');
		style.textContent =
			'[data-state=open] { animation-name: in } [data-state=closed] { animation-name: out }';
		document.head.append(style);
		try {
			renderWithProviders(<AiSummaryModal />);
			openSummary('n1');
			await screen.findByText(/temporary failure/i);

			act(() => useAiSummaryStore.getState().close());

			expect(screen.getByRole('button', { name: /retry/i, hidden: true })).toBeDisabled();
		} finally {
			style.remove();
		}
	});
});
