import { createHmac } from 'node:crypto';
import { messageOf } from './replies.ts';
import request from './request.ts';

const SECRET = 'proxy-test-secret';
const now = () => Math.floor(Date.now() / 1000);
const claims = () => ({ iss: 'netlify', deploy_context: 'production', exp: now() + 60 });
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
const sign = (content: unknown, secret = SECRET) => {
	const text = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(content)}`;
	return `${text}.${createHmac('sha256', secret).update(text).digest('base64url')}`;
};

process.env['PROXY_SECRET'] = SECRET;
const { default: app } = await import('../app.ts');

// how many requests a visitor has left tells which address the server counts
const left = async (visitor: string, netlify: string, signature?: string) => {
	let req = request(app)
		.post('/api/notes/search')
		.set('X-Forwarded-For', netlify)
		.set('X-Nf-Client-Connection-Ip', visitor);
	if (signature !== undefined) req = req.set('x-nf-sign', signature);
	const { ratelimit } = (await req).headers;
	return Number(/remaining=(\d+)/.exec(String(ratelimit))?.[1]);
};

let warnings: unknown[];
beforeEach(() => {
	warnings = [];
	vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => void warnings.push(...args));
});
afterEach(() => {
	vi.restoreAllMocks();
});

it('counts one IPv6 network as one visitor', async () => {
	expect(await left('2001:db8::1', '100.64.0.2', sign(claims()))).toBe(29);
	expect(await left('2001:db8::2', '100.64.0.2', sign(claims()))).toBe(28);
});

it('counts each visitor alone when Netlify signed the request', async () => {
	expect(await left('203.0.113.1', '100.64.0.1', sign(claims()))).toBe(29);
	expect(await left('203.0.113.1', '100.64.0.1', sign(claims()))).toBe(28);
	expect(await left('203.0.113.2', '100.64.0.1', sign(claims()))).toBe(29);
	expect(await left('203.0.113.3', '100.64.0.1', sign({ ...claims(), exp: now() - 30 }))).toBe(29);
	expect(warnings).toEqual([]);
});

it.each<[string, () => string | undefined]>([
	['no signature', () => undefined],
	['an empty signature', () => ''],
	['a wrong secret', () => sign(claims(), 'other')],
	['changed content', () => sign(claims()).replace(/\.[^.]+\./, `.${encode(claims())}x.`)],
	['no algorithm', () => `${encode({ alg: 'none' })}.${encode(claims())}.`],
	['a short signature', () => sign(claims()).slice(0, -4)],
	['two parts', () => sign(claims()).split('.').slice(0, 2).join('.')],
	['a very long text', () => 'a'.repeat(5000)],
	['content that is only a text', () => sign('x')],
	['another sender', () => sign({ ...claims(), iss: 'other' })],
	['a preview', () => sign({ ...claims(), deploy_context: 'deploy-preview' })],
	['an old signature', () => sign({ ...claims(), exp: now() - 61 })],
	['no end date', () => sign({ iss: 'netlify', deploy_context: 'production' })],
	['a text as end date', () => sign({ ...claims(), exp: 'never' })],
])('refuses a request with %s', async (_case, signature) => {
	let req = request(app).get('/api/auth/me').set('X-Nf-Client-Connection-Ip', '203.0.113.1');
	const value = signature();
	if (value !== undefined) req = req.set('x-nf-sign', value);
	const res = await req;
	expect(res.status).toBe(403);
	expect(messageOf(res)).toBe('Request refused');
	expect(warnings).toHaveLength(1);
	expect(warnings.join(' ')).not.toMatch(/203\.0\.113|eyJ/);
});

it('answers the health check without a signature', async () => {
	expect((await request(app).get('/')).status).toBe(200);
});
