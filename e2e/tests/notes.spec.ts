import { addNote, deleteNote, expect, noteTitle, test } from '../fixtures.ts';

const UNDO_WINDOW_MS = 10_000;

test('creates a note that is still there after a refresh', async ({ home }) => {
	await home.getByRole('button', { name: 'Add a note' }).click();
	await expect(home.getByRole('button', { name: 'Save' })).toBeDisabled();
	await home.keyboard.press('Escape');

	await addNote(home, 'Trip plan');
	await expect(home.getByRole('alert')).toContainText('Note added');

	await home.reload();
	await expect(noteTitle(home, 'Trip plan')).toBeVisible();
});

test('edits a note', async ({ home }) => {
	await addNote(home, 'Trip plan');
	await home.getByRole('button', { name: 'Edit note' }).click();
	const dialog = home.getByRole('dialog', { name: 'Edit Note' });
	await dialog.getByLabel('Title:').fill('Trip plan for May');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(home.getByRole('alert')).toContainText('Note updated');

	await home.reload();
	await expect(noteTitle(home, 'Trip plan for May')).toBeVisible();
	await expect(noteTitle(home, 'Trip plan')).toHaveCount(0);
});

test('undo keeps the note and sends no delete', async ({ home }) => {
	await addNote(home, 'Trip plan');
	const deletes: string[] = [];
	home.on('request', (request) => {
		if (request.method() === 'DELETE') deletes.push(request.url());
	});

	await deleteNote(home);
	await expect(noteTitle(home, 'Trip plan')).toHaveCount(0);
	await home.getByRole('button', { name: 'Undo' }).click();
	await expect(noteTitle(home, 'Trip plan')).toBeVisible();

	await home.clock.fastForward(UNDO_WINDOW_MS + 1_000);
	await home.reload();
	await expect(noteTitle(home, 'Trip plan')).toBeVisible();
	expect(deletes).toEqual([]);
});

test('deletes the note after the undo window', async ({ home }) => {
	await addNote(home, 'Trip plan');
	await deleteNote(home);
	await expect(home.getByRole('button', { name: 'Undo' })).toBeVisible();

	const deleted = home.waitForResponse((response) => response.request().method() === 'DELETE');
	await home.clock.fastForward(UNDO_WINDOW_MS + 1_000);
	expect((await deleted).status()).toBe(200);

	await home.reload();
	await expect(home.getByText(/nothing in here/i)).toBeVisible();
});
