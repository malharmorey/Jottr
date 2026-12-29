import { readFileSync } from 'node:fs';
import { API_URL, STATISTICS_URL } from './ports.ts';

const LIVE_API = 'https://jottr-app-server-696259143612.asia-south1.run.app';
const LIVE_STATISTICS = 'https://eu.i.posthog.com';

const readSiteHeaders = () => {
	const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
	const block = toml.split('[[headers]]').find((part) => part.includes('for = "/*"'));
	if (!block?.includes(LIVE_API)) {
		throw new Error('netlify.toml has no header rule for the live API address');
	}
	const headers: Record<string, string> = {};
	for (const [, name, value] of block.matchAll(/^\s*([\w-]+) = "(.*)"$/gm)) {
		if (name && value && name !== 'for')
			headers[name] = value.replace(LIVE_API, API_URL).replace(LIVE_STATISTICS, STATISTICS_URL);
	}
	return headers;
};

export default { preview: { headers: readSiteHeaders() } };
