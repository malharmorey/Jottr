import { existsSync, readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import { API_URL, STATISTICS_URL } from './ports.ts';

const LIVE_STATISTICS = 'https://eu.i.posthog.com';

const readSiteHeaders = () => {
	const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
	const block = toml.split('[[headers]]').find((part) => part.includes('for = "/*"'));
	// This preview does not read redirects, and this rule would hide the real 404 page
	if (toml.includes('from = "/*"')) throw new Error('netlify.toml sends each address to one page');
	if (!block) {
		throw new Error('netlify.toml has no header rule for all pages');
	}
	const headers: Record<string, string> = {};
	for (const [, name, value] of block.matchAll(/^\s*([\w-]+) = "(.*)"$/gm)) {
		if (name && value && name !== 'for')
			headers[name] = value.replace(LIVE_STATISTICS, STATISTICS_URL);
	}
	return headers;
};

type Handler = (request: IncomingMessage, response: ServerResponse, next: () => void) => void;
type PreviewServer = { config: { root: string }; middlewares: { use: (handler: Handler) => void } };

// The live site also sends 404.html when an address has no file
const notFoundPage = {
	name: 'not-found-page',
	configurePreviewServer: (server: PreviewServer) => () => {
		const folder = join(server.config.root, 'dist');
		server.middlewares.use((request, response, next) => {
			const { pathname } = new URL(request.url ?? '/', 'http://localhost');
			if (existsSync(join(folder, pathname))) return next();
			response.writeHead(404, { ...readSiteHeaders(), 'Content-Type': 'text/html' });
			response.end(readFileSync(join(folder, '404.html')));
		});
	},
};

// one address for the page and the API, as on the live site
export default {
	appType: 'mpa',
	plugins: [notFoundPage],
	preview: { headers: readSiteHeaders(), proxy: { '/api': API_URL } },
};
