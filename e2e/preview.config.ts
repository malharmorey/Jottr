import { readFileSync } from 'node:fs';
import { API_URL } from './ports.ts';

const LIVE_API = 'https://jottr-app-server-696259143612.asia-south1.run.app';

// The tests run with the same response headers as the live site, so a rule that blocks
// something in the app fails here first. Only the API address is different.
const readSiteHeaders = () => {
	const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');
	const block = toml.split('[[headers]]').find((part) => part.includes('for = "/*"'));
	if (!block?.includes(LIVE_API)) {
		throw new Error('netlify.toml has no header rule for the live API address');
	}
	const headers: Record<string, string> = {};
	for (const [, name, value] of block.matchAll(/^\s*([\w-]+) = "(.*)"$/gm)) {
		if (name && value && name !== 'for') headers[name] = value.replace(LIVE_API, API_URL);
	}
	return headers;
};

export default { preview: { headers: readSiteHeaders() } };
