import { defineConfig, devices } from '@playwright/test';
import { API_URL, SITE_URL, STATISTICS_URL } from './ports.ts';

const isCI = Boolean(process.env['CI']);

export default defineConfig({
	testDir: './tests',
	fullyParallel: true,
	forbidOnly: isCI,
	failOnFlakyTests: isCI,
	retries: isCI ? 1 : 0,
	workers: isCI ? 2 : 3,
	reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
	use: {
		baseURL: SITE_URL,
		reducedMotion: 'reduce',
		trace: 'retain-on-failure',
	},
	projects: [
		{ name: 'chromium', use: devices['Desktop Chrome'], testIgnore: /phone/ },
		{ name: 'iphone', use: devices['iPhone 15'], testMatch: /phone/ },
	],
	// Never reuse a running server: a normal dev server writes to the real test database
	webServer: [
		{
			name: 'api',
			cwd: '../server',
			command: 'npm run build && node tests/e2eServer.ts',
			url: API_URL,
			timeout: 180_000,
			reuseExistingServer: false,
			gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
		},
		{
			name: 'site',
			cwd: '../client',
			command:
				'npm run build && npx vite preview --config ../e2e/preview.config.ts --port 4173 --strictPort',
			env: {
				VITE_HOST: API_URL,
				VITE_POSTHOG_HOST: STATISTICS_URL,
				VITE_POSTHOG_TOKEN: 'phc_test',
			},
			url: SITE_URL,
			timeout: 90_000,
			reuseExistingServer: false,
		},
	],
});
