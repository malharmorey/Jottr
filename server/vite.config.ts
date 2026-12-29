import { defineConfig } from 'vite';

// Puts the server and all its packages into one file, so that a cold start opens one file and
// not hundreds.
export default defineConfig({
	ssr: { noExternal: true },
	build: {
		ssr: 'index.ts',
		target: 'node26',
		rolldownOptions: { output: { codeSplitting: false } },
	},
});
