import { readFileSync } from 'node:fs';
import { API_URL, STATISTICS_URL } from './ports.ts';

const LIVE_STATISTICS = 'https://eu.i.posthog.com';

const readSiteHeaders = () => {
	const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
	const block = toml.split('[[headers]]').find((part) => part.includes('for = "/*"'));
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

// one address for the page and the API, as on the live site
export default { preview: { headers: readSiteHeaders(), proxy: { '/api': API_URL } } };
