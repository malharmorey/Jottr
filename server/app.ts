import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import authRouter from './routes/auth.ts';
import notesRouter from './routes/notes.ts';
import { statusOf } from './lib/errors.ts';
import { isRecord } from './lib/guards.ts';
import { reportError } from './lib/reportError.ts';
import type { Failure } from './lib/wire.ts';
import { netlifyProxy } from './middleware/netlifyProxy.ts';
import { sameOrigin } from './middleware/sameOrigin.ts';

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/api', netlifyProxy, sameOrigin, (_req, res, next) => {
	res.set('Cache-Control', 'no-store');
	next();
});
app.use(express.json({ limit: '18kb', inflate: false }));
app.use(
	cors({
		origin: (origin, cb) => {
			const allowed = origin === process.env.CLIENT_ORIGIN;
			if (origin && !allowed) console.warn(`CORS rejected origin: ${origin}`);
			cb(null, allowed);
		},
	})
);

app.use('/api/auth', authRouter);
app.use('/api/notes', notesRouter);

app.get('/', (_req, res) => {
	res.status(200).send('Welcome to server!');
});

// Keeps request text out of the logs
app.use(async (err: unknown, _req: Request, res: Response<Failure>, next: NextFunction) => {
	if (res.headersSent) return next(err);
	if (isRecord(err) && err['type'] === 'entity.too.large') {
		return res.status(413).json({ success: false, message: 'Request too large' });
	}
	const status = statusOf(err) ?? 500;
	if (status >= 400 && status < 500) {
		return res.status(status).json({ success: false, message: 'Invalid request' });
	}
	await reportError(err);
	res.status(500).json({ success: false, message: 'Internal server error' });
});

export default app;
