import { randomInt, randomUUID } from 'node:crypto';
import { expect, test as base, type Page } from '@playwright/test';
import { API_URL, SITE_URL } from './ports.ts';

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

	// Its own address for each account, so the signup limit does not stop the tests
	user: async ({ request }, use) => {
		const user = newUser();
		const address = [10, randomInt(256), randomInt(256), randomInt(1, 255)].join('.');
		const reply = await request.post(`${API_URL}/api/auth/createUser`, {
			data: user,
			headers: { 'X-Forwarded-For': address, Origin: SITE_URL },
		});
		expect(reply.status()).toBe(200);
		await use(user);
	},

	home: async ({ page, user }, use) => {
		await page.clock.install();
		await logIn(page, user);
		await expect(page.getByRole('heading', { name: 'Your Notes' })).toBeVisible();
		await use(page);
	},
});

export { expect };
