import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		environment: 'node',
		globals: true,
		globalSetup: './tests/downloadMongo.ts',
		setupFiles: './tests/setup.ts',
		hookTimeout: 60000,
		coverage: {
			provider: 'v8',
			reporter: ['text', 'html'],
			include: ['app.{js,ts}', 'lib/**', 'middleware/**', 'models/**', 'routes/**'],
		},
	},
});
