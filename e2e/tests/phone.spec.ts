import { addNote, deleteNote, expect, noteTitle, test } from '../fixtures.ts';

test('the main flow works on a phone', async ({ home, user }) => {
	await addNote(home, 'Milk and eggs');

	await deleteNote(home);
	await home.getByRole('button', { name: 'Undo' }).click();
	await expect(noteTitle(home, 'Milk and eggs')).toBeVisible();

	await home.getByRole('button', { name: 'Search notes' }).click();
	await home.getByRole('textbox', { name: 'Search notes' }).fill('milk');
	await expect(noteTitle(home, 'Milk and eggs')).toBeVisible();

	await home.getByRole('button', { name: 'Toggle navigation' }).click();
	await home.getByRole('button', { name: user.name }).click();
	await home.getByRole('menuitem', { name: 'Logout' }).click();
	await expect(home).toHaveURL('/login');
});
