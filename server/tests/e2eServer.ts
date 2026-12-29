// The real app for the browser tests, with an in-memory database and a fake AI service.
// It never reads .env, so it can not reach Atlas or the real AI.
import './setup.ts';
import http from 'node:http';

const API_PORT = 8081;
const AI_PORT = 8082;

process.env.CLIENT_ORIGIN = 'http://localhost:4173';
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${AI_PORT}`;

// The compiled app, the same files as in production. It makes the AI client when it loads,
// so the address must be set before this import.
const { default: app } = await import('../dist/app.js');
const { connectTestDb, disconnectTestDb } = await import('./db.ts');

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

await connectTestDb();
app.listen(API_PORT);

process.on('SIGTERM', () => {
	void disconnectTestDb().then(() => process.exit(0));
});
