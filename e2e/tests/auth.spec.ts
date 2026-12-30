import { expect, logIn, newUser, test } from '../fixtures.ts';

test('logs in, stays logged in after a refresh, and logs out', async ({ page, user }) => {
	await logIn(page, user);
	await expect(page.getByRole('heading', { name: 'Your Notes' })).toBeVisible();
	const menu = page.getByRole('button', { name: user.name });
	await expect(menu).toBeVisible();

	await page.reload();
	await expect(menu).toBeVisible();

	await menu.click();
	await page.getByRole('menuitem', { name: 'Logout' }).click();
	await expect(page).toHaveURL('/login');
	await expect(menu).toBeHidden();

	await page.goto('/');
	await expect(page).toHaveURL('/login');
});

test('uses one login in all tabs', async ({ page, user }) => {
	await logIn(page, user);
	await expect(page.getByRole('heading', { name: 'Your Notes' })).toBeVisible();
	const cookies = await page.context().cookies();
	expect(cookies).toEqual([expect.objectContaining({ httpOnly: true, sameSite: 'Strict' })]);

	const secondTab = await page.context().newPage();
	await secondTab.goto('/login');
	await secondTab.getByRole('button', { name: user.name }).click();
	await secondTab.getByRole('menuitem', { name: 'Logout' }).click();
	await expect(secondTab).toHaveURL('/login');
	await expect(page).toHaveURL('/login');
	await expect(page.getByRole('button', { name: user.name })).toBeHidden();
});

test('refuses a wrong password', async ({ page, user }) => {
	await logIn(page, { ...user, password: 'Wrong@secret1' });
	await expect(page.getByRole('alert')).toContainText('Incorrect email or password');
	await expect(page).toHaveURL('/login');
});

test('signs up a new user', async ({ page }) => {
	const user = newUser();
	await page.goto('/signup');
	await page.getByLabel('Full Name').fill(user.name);
	await page.getByLabel('Username').fill(user.email);
	await page.getByLabel('Password', { exact: true }).fill(user.password);
	await page.getByRole('button', { name: 'Sign Up' }).click();

	await expect(page.getByRole('heading', { name: 'Your Notes' })).toBeVisible();
	await expect(page.getByRole('button', { name: user.name })).toBeVisible();
});
