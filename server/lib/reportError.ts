import mongoose from 'mongoose';

// Public: it can only send data. K_SERVICE exists only on the live server.
const TOKEN = 'phc_urb6ZVh6m59k4cjJfQoAnDuDQRTPzuKoXaNwuRgPdw5k';
const host =
	process.env['POSTHOG_HOST'] ?? (process.env['K_SERVICE'] ? 'https://eu.i.posthog.com' : null);

const isDatabaseError = (error: Error): boolean =>
	error instanceof mongoose.Error || error instanceof mongoose.mongo.MongoError;

const readFrames = (stack: string) =>
	[...stack.matchAll(/^\s+at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/gm)].map(
		([, name = '?', filename, line, column]) => ({
			platform: 'custom',
			lang: 'javascript',
			function: name,
			filename,
			lineno: Number(line),
			colno: Number(column),
			resolved: true,
		})
	);

export const reportError = async (thrown: unknown): Promise<void> => {
	const error = thrown instanceof Error ? thrown : new Error('Something that is not an error');
	// The message of a database error can hold the text of the user
	const message = isDatabaseError(error) ? 'Database error' : error.message;
	const frames = readFrames(error.stack ?? '');
	console.error(
		[`${error.name}: ${message}`, ...frames.map((f) => `    at ${f.filename}:${f.lineno}`)].join(
			'\n'
		)
	);
	if (!host) return;
	// Cloud Run stops the CPU after the reply, so the report goes first
	await fetch(`${host}/i/v0/e/`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		signal: AbortSignal.timeout(2000),
		body: JSON.stringify({
			api_key: TOKEN,
			event: '$exception',
			distinct_id: 'server',
			properties: {
				$process_person_profile: false,
				$exception_list: [
					{
						type: error.name,
						value: message,
						mechanism: { handled: true, synthetic: false },
						stacktrace: { type: 'raw', frames },
					},
				],
			},
		}),
	}).catch(() => {});
};
