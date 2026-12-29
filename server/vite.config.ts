import { defineConfig } from 'vite';

// Packs the server and its packages into one file for a faster cold start
export default defineConfig({
	ssr: { noExternal: true },
	build: {
		ssr: 'index.ts',
		target: 'node26',
		rolldownOptions: { output: { codeSplitting: false } },
	},
});
