import { expect, test } from '../fixtures.ts';

const TEN_MINUTES = 10 * 60_000;

test('offers a refresh when a new version is live, and keeps the login', async ({ home }) => {
	const popup = home.getByText('A new version of Jottr is ready.');
	await home.clock.fastForward(TEN_MINUTES + 1_000);
	await expect(popup).toHaveCount(0);

	await home.route('/', async (route) => {
		if (route.request().resourceType() !== 'fetch') return route.continue();
		await route.fulfill({ body: '<script type="module" src="/assets/index-newer.js"></script>' });
	});
	await home.clock.fastForward(TEN_MINUTES + 1_000);
	await expect(popup).toBeVisible();

	await home.getByRole('button', { name: 'Refresh' }).click();
	await expect(popup).toHaveCount(0);
	await expect(home.getByRole('heading', { name: 'Your Notes' })).toBeVisible();
});
