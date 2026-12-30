import { createHmac, timingSafeEqual } from 'node:crypto';
import { isRecord } from './guards.ts';

// Netlify signs just before the request, but a sleeping server needs time to start
const EXTRA_SECONDS = 60;

const readClaims = (text: string): unknown => {
	try {
		return JSON.parse(Buffer.from(text, 'base64url').toString('utf8'));
	} catch {
		return null;
	}
};

export const checkSignature = (header: string | undefined, secret: string) => {
	const [head, content, signature] = header?.split('.') ?? [];
	if (!head || !content || !signature) return 'missing';
	const expected = createHmac('sha256', secret).update(`${head}.${content}`).digest();
	const given = Buffer.from(signature, 'base64url');
	if (given.length !== expected.length || !timingSafeEqual(given, expected)) return 'wrong';

	const claims = readClaims(content);
	if (!isRecord(claims) || claims['iss'] !== 'netlify') return 'wrong';
	if (claims['deploy_context'] !== 'production') return 'not production';
	const { exp } = claims;
	const isFresh = typeof exp === 'number' && exp + EXTRA_SECONDS > Date.now() / 1000;
	return isFresh ? 'good' : 'old';
};
