// Starts the same file as in production for the browser tests, with an in-memory database and
// a fake AI service.
import { spawn } from 'node:child_process';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

const API_PORT = 8081;
const AI_PORT = 8082;

http
	.createServer((_req, res) => {
		res.writeHead(200, { 'Content-Type': 'application/json' });
		res.end(
			JSON.stringify({
				id: 'msg_e2e',
				type: 'message',
				role: 'assistant',
				model: 'fake',
				content: [{ type: 'text', text: 'A short summary from the fake AI.' }],
				stop_reason: 'end_turn',
				stop_sequence: null,
				usage: { input_tokens: 1, output_tokens: 1 },
			})
		);
	})
	.listen(AI_PORT, '127.0.0.1');

// With a password, as in production, so the tests also use that part of the file
const mongod = await MongoMemoryServer.create({
	auth: { enable: true, customRootName: 'e2e', customRootPwd: 'e2e' },
});

const server = spawn(
	process.execPath,
	[fileURLToPath(new URL('../dist/index.js', import.meta.url))],
	{
		// Only these values, and not the folder with .env. So it can not reach Atlas or the real AI.
		cwd: tmpdir(),
		env: {
			PORT: String(API_PORT),
			MONGO_URI: `mongodb://e2e:e2e@127.0.0.1:${mongod.instanceInfo?.port}/?authSource=admin`,
			MONGO_USERNAME: 'unused',
			MONGO_PASSWORD: 'unused',
			MONGO_CLUSTER: 'unused',
			MONGO_DBNAME: 'unused',
			JWT_SECRET_KEY: 'test-jwt-secret',
			CLIENT_ORIGIN: 'http://localhost:4173',
			ANTHROPIC_API_KEY: 'test-dummy-key',
			ANTHROPIC_BASE_URL: `http://127.0.0.1:${AI_PORT}`,
		},
		stdio: 'inherit',
	}
);
server.on('exit', (code) => process.exit(code ?? 1));

process.on('SIGTERM', () => {
	server.removeAllListeners('exit');
	server.kill();
	void mongod.stop().then(() => process.exit(0));
});
