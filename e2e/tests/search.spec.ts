import { addNote, expect, noteTitle, test } from '../fixtures.ts';

test('finds notes by title and shows all notes again after clearing', async ({ home }) => {
	await addNote(home, 'Milk and eggs');
	await addNote(home, 'Trip plan');
	const search = home.getByRole('textbox', { name: 'Search notes' });

	await search.fill('milk');
	await expect(noteTitle(home, 'Trip plan')).toHaveCount(0);
	await expect(noteTitle(home, 'Milk and eggs')).toBeVisible();

	await search.fill('zzz');
	await expect(home.getByText('No notes match your search.')).toBeVisible();

	await home.getByRole('button', { name: 'Clear search' }).click();
	await expect(noteTitle(home, 'Trip plan')).toBeVisible();
	await expect(noteTitle(home, 'Milk and eggs')).toBeVisible();
});
