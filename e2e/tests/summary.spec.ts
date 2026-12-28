import { addNote, expect, test } from '../fixtures.ts';

test('shows a summary with the AI notice and asks the server only once', async ({ home }) => {
	await addNote(home, 'Trip plan');
	let calls = 0;
	home.on('request', (request) => {
		if (request.method() === 'POST' && request.url().includes('/summarize/')) calls += 1;
	});
	const dialog = home.getByRole('dialog', { name: 'AI Summary' });

	for (let open = 0; open < 2; open += 1) {
		await home.getByRole('button', { name: 'Summarize note' }).click();
		await expect(dialog).toContainText('A short summary from the fake AI.');
		await expect(dialog).toContainText('AI can make mistakes');
		await dialog.getByRole('button', { name: 'Close' }).click();
		await expect(dialog).toBeHidden();
	}
	expect(calls).toBe(1);
});
