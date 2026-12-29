import { screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { vi } from 'vitest';
import NotesList from '../Components/NotesList';
import ConfirmDeleteModal from '../Components/ConfirmDeleteModal';
import AlertToaster from '../Components/AlertToaster';
import { renderWithProviders, login } from './renderWithProviders';
import { jsonReply, toReply, urlOf } from './mockFetch';

const note = {
	_id: 'n1',
	title: 'Pay the rent',
	description: 'Due on the first',
	tag: 'todo',
	date: Date.now(),
};

const renderScreen = () =>
	renderWithProviders(
		<>
			<NotesList />
			<ConfirmDeleteModal />
			<AlertToaster />
		</>
	);

const confirmDelete = async (user: UserEvent) => {
	await screen.findByText('Pay the rent');
	await user.click(screen.getByRole('button', { name: /delete note/i }));
	await screen.findByText('Warning!');
	await user.click(screen.getByRole('button', { name: /^delete$/i }));
	await screen.findByText('Note deleted');
};

describe('delete commit', () => {
	it('sends the real DELETE when the undo toast is closed', async () => {
		const user = userEvent.setup();
		login('Alice');
		// the reload never answers, so it can not hide a note that comes back
		let deleted = false;
		const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((url) => {
			if (urlOf(url).includes('deletenote')) {
				deleted = true;
				return Promise.resolve(jsonReply({ success: true }));
			}
			if (deleted) return new Promise(() => {});
			return Promise.resolve(
				jsonReply({ success: true, notes: [toReply(note)], nextCursor: null })
			);
		});
		renderScreen();

		await confirmDelete(user);
		await user.click(screen.getByRole('button', { name: /close/i }));

		await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(3));
		const del = fetchSpy.mock.calls.find((c) => urlOf(c[0]).includes('/deletenote/n1'));
		expect(del?.[1]?.method).toBe('DELETE');
		expect(screen.queryByText('Pay the rent')).not.toBeInTheDocument();
	});

	it('restores the note and toasts when the delete fails', async () => {
		const user = userEvent.setup();
		login('Alice');
		vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
			urlOf(url).includes('deletenote')
				? Promise.resolve(jsonReply({ success: false, message: 'Delete failed' }, false))
				: Promise.resolve(jsonReply({ success: true, notes: [toReply(note)], nextCursor: null }))
		);
		renderScreen();

		await confirmDelete(user);
		await user.click(screen.getByRole('button', { name: /close/i }));

		expect(await screen.findByText('Delete failed')).toBeInTheDocument();
		expect(await screen.findByText('Pay the rent')).toBeInTheDocument();
	});
});
