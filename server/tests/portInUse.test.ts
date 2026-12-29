import { spawn } from 'node:child_process';
import net from 'node:net';

// Starts the real entry. The database address is not reachable, and that is fine here.
it('stops with an error when the port is in use', async () => {
	const blocker = net.createServer().listen(0);
	await new Promise((resolve) => blocker.once('listening', resolve));

	const address = blocker.address();
	if (address === null || typeof address === 'string') throw new Error('No port in use');

	const child = spawn(process.execPath, ['index.ts'], {
		env: {
			PATH: process.env.PATH,
			PORT: String(address.port),
			DOTENV_CONFIG_PATH: '/dev/null',
			MONGO_USERNAME: 'x',
			MONGO_PASSWORD: 'x',
			MONGO_CLUSTER: 'x.invalid',
			MONGO_DBNAME: 'x',
			JWT_SECRET_KEY: 'x',
			CLIENT_ORIGIN: 'x',
			ANTHROPIC_API_KEY: 'x',
		},
	});
	let output = '';
	child.stdout.on('data', (chunk: unknown) => (output += String(chunk)));
	child.stderr.on('data', (chunk: unknown) => (output += String(chunk)));

	const code = await new Promise((resolve) => child.once('exit', resolve));
	blocker.close();
	expect(code).not.toBe(0);
	expect(output).toContain('EADDRINUSE');
	expect(output).not.toContain('listening on port');
}, 20_000);
