import { spawnSync } from 'node:child_process';

const settings = {
	PATH: process.env.PATH,
	MONGO_USERNAME: 'x',
	MONGO_PASSWORD: 'x',
	MONGO_CLUSTER: 'x.invalid',
	MONGO_DBNAME: 'x',
	CLIENT_ORIGIN: 'x',
	ANTHROPIC_API_KEY: 'x',
};
const start = (extra: Record<string, string>) =>
	spawnSync(process.execPath, ['lib/checkEnv.ts'], { env: { ...settings, ...extra } });

it.each([
	['on a computer without the proxy secret', {}, 0],
	['on Google Cloud with the proxy secret', { K_SERVICE: 'api', PROXY_SECRET: 'x' }, 0],
	['on Google Cloud without it: stops', { K_SERVICE: 'api' }, 1],
])('starts %s', (_case, extra, code) => {
	const { status, stderr } = start(extra);
	expect(status).toBe(code);
	expect(String(stderr).includes('PROXY_SECRET')).toBe(code === 1);
});
