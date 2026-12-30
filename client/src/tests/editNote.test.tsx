import { screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { vi } from 'vitest';
import NoteModal from '../Components/NoteModal';
import NotesList from '../Components/NotesList';
import AiSummaryModal from '../Components/AiSummaryModal';
import AlertToaster from '../Components/AlertToaster';
import { renderWithProviders, login } from './renderWithProviders';
import { jsonReply, toReply, urlOf } from './mockFetch';

const note = {
	_id: 'n1',
	title: 'Title one',
	description: 'Description one',
	tag: 'work',
	date: Date.now(),
};
const list = { success: true, notes: [toReply(note)], nextCursor: null };

const renderScreen = () =>
	renderWithProviders(
		<>
			<NotesList />
			<NoteModal />
			<AiSummaryModal />
			<AlertToaster />
		</>
	);

const changeTitle = async (user: UserEvent, title: string) => {
	await user.click(await screen.findByRole('button', { name: /edit note/i }));
	const field = await screen.findByLabelText('Title:');
	await user.clear(field);
	await user.type(field, title);
	await user.click(screen.getByRole('button', { name: /save/i }));
};

describe('edit note', () => {
	it('shows the new text at once, and after a failed update the old text and the open note', async () => {
		const user = userEvent.setup();
		login('Alice');
		const update = Promise.withResolvers<Response>();
		let listed = false;
		const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
			if (urlOf(url).includes('updatenote')) return update.promise;
			// a reload never answers, so it can not hide a missing rollback
			if (listed) return new Promise(() => {});
			listed = true;
			return Promise.resolve(jsonReply(list));
		});
		renderScreen();
		await changeTitle(user, 'A doomed edit');

		expect(await screen.findByRole('heading', { name: 'A doomed edit' })).toBeInTheDocument();
		const sent = fetchSpy.mock.calls.find(([url]) => urlOf(url).includes('/updatenote/n1'));
		expect(sent?.[1]?.body).toBe(JSON.stringify({ title: 'A doomed edit' }));

		update.resolve(jsonReply({ success: false, message: 'Update failed' }, false));
		expect(await screen.findByText('Update failed')).toBeInTheDocument();
		// the open note hides the list from screen readers
		expect(screen.getByRole('heading', { name: 'Title one', hidden: true })).toBeInTheDocument();
		expect(screen.getByLabelText('Title:')).toHaveValue('A doomed edit');
		expect(screen.queryByText('A doomed edit')).not.toBeInTheDocument();
	});

	it('can remove the tag, and sends nothing without a change', async () => {
		const user = userEvent.setup();
		login('Alice');
		const fetchSpy = vi
			.spyOn(globalThis, 'fetch')
			.mockImplementation(async (url) =>
				jsonReply(urlOf(url).includes('updatenote') ? { success: true } : list)
			);
		renderScreen();
		const updates = () => fetchSpy.mock.calls.filter(([url]) => urlOf(url).includes('updatenote'));

		await user.click(await screen.findByRole('button', { name: /edit note/i }));
		await user.click(await screen.findByRole('button', { name: /save/i }));
		await waitFor(() => expect(screen.queryByLabelText('Title:')).not.toBeInTheDocument());
		expect(updates()).toEqual([]);

		await user.click(await screen.findByRole('button', { name: /edit note/i }));
		await user.clear(await screen.findByLabelText('Tags:'));
		await user.click(screen.getByRole('button', { name: /save/i }));
		await screen.findByText('Note updated');
		expect(updates().map(([, init]) => init?.body)).toEqual([JSON.stringify({ tag: '' })]);
	});

	it('gives an edited note a new summary', async () => {
		const user = userEvent.setup();
		login('Alice');
		let edited = false;
		vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
			if (urlOf(url).includes('updatenote')) {
				edited = true;
				return Promise.resolve(jsonReply({ success: true }));
			}
			if (urlOf(url).includes('summarize')) {
				const summary = edited ? 'New summary' : 'Old summary';
				return Promise.resolve(jsonReply({ success: true, summary }));
			}
			return Promise.resolve(jsonReply(list));
		});
		renderScreen();

		await user.click(await screen.findByRole('button', { name: /summarize note/i }));
		await screen.findByText('Old summary');
		await user.keyboard('{Escape}');
		await waitFor(() => expect(screen.queryByText('Old summary')).not.toBeInTheDocument());

		await changeTitle(user, 'Another title');
		await screen.findByText('Note updated');
		await user.click(await screen.findByRole('button', { name: /summarize note/i }));
		expect(await screen.findByText('New summary')).toBeInTheDocument();
	});
});
