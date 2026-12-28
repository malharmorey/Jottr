import { randomInt, randomUUID } from 'node:crypto';
import { expect, test as base, type Page } from '@playwright/test';
import { API_URL } from './ports.ts';

type User = { name: string; email: string; password: string };

type Fixtures = {
	offlineFromInternet: undefined;
	user: User;
	home: Page;
};

const PASSWORD = 'Sup3r@secret';

export const newUser = (): User => ({
	name: 'Browser Test',
	email: `e2e-${randomUUID()}@test.local`,
	password: PASSWORD,
});

export const logIn = async (page: Page, { email, password }: Omit<User, 'name'>) => {
	await page.goto('/login');
	await page.getByLabel('Username').fill(email);
	await page.getByLabel('Password', { exact: true }).fill(password);
	await page.getByRole('button', { name: 'Log In' }).click();
};

export const addNote = async (page: Page, title: string, text = 'Some text for this note') => {
	await page.getByRole('button', { name: 'Add a note' }).click();
	const dialog = page.getByRole('dialog', { name: 'New Note' });
	await dialog.getByLabel('Title:').fill(title);
	await dialog.getByLabel('Note:', { exact: true }).fill(text);
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toBeHidden();
	await expect(noteTitle(page, title)).toBeVisible();
};

export const deleteNote = async (page: Page) => {
	await page.getByRole('button', { name: 'Delete note' }).click();
	const dialog = page.getByRole('dialog', { name: 'Warning!' });
	await dialog.getByRole('button', { name: 'Delete' }).click();
};

export const noteTitle = (page: Page, title: string) =>
	page.getByRole('heading', { level: 4, name: title, exact: true });

export const test = base.extend<Fixtures>({
	// Blocks fonts and any call to the live app, and fails when the site headers block something
	offlineFromInternet: [
		async ({ page }, use) => {
			const blocked: string[] = [];
			page.on('console', (message) => {
				if (message.text().includes('Content Security Policy')) blocked.push(message.text());
			});
			await page.route(/^https:/, (route) => route.abort());
			await use(undefined);
			expect(blocked).toEqual([]);
		},
		{ auto: true },
	],

	// A new account for each test. The server allows 5 signups a day for one address,
	// so each account comes from its own made-up address.
	user: async ({ request }, use) => {
		const user = newUser();
		const address = [10, randomInt(256), randomInt(256), randomInt(1, 255)].join('.');
		const reply = await request.post(`${API_URL}/api/auth/createUser`, {
			data: user,
			headers: { 'X-Forwarded-For': address },
		});
		expect(reply.status()).toBe(200);
		await use(user);
	},

	// The notes page of a user who is logged in
	home: async ({ page, user }, use) => {
		// Time runs normally until a test moves it forward
		await page.clock.install();
		await logIn(page, user);
		await expect(page.getByRole('heading', { name: 'Your Notes' })).toBeVisible();
		await use(page);
	},
});

export { expect };
