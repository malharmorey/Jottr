import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import authRouter from './routes/auth.ts';
import notesRouter from './routes/notes.ts';
import { statusOf } from './lib/errors.ts';
import { isRecord } from './lib/guards.ts';
import type { Failure } from './lib/wire.ts';

const app = express();
app.set('trust proxy', 1);

//Middleware function
app.use(helmet());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '18kb', inflate: false }));
app.use(
	cors({
		origin: (origin, cb) => {
			const allowed = origin === process.env.CLIENT_ORIGIN;
			if (!allowed) console.warn(`CORS rejected origin: ${origin}`);
			cb(null, allowed);
		},
	})
);

// Available Routes
app.use('/api/auth', authRouter);
app.use('/api/notes', notesRouter);

app.get('/', (_req, res) => {
	res.status(200).send('Welcome to server!');
});

// Express's own handler would log the error with the request text in it, also a password
app.use((err: unknown, _req: Request, res: Response<Failure>, next: NextFunction) => {
	if (res.headersSent) return next(err);
	if (isRecord(err) && err['type'] === 'entity.too.large') {
		return res.status(413).json({ success: false, message: 'Request too large' });
	}
	const status = statusOf(err) ?? 500;
	if (status >= 400 && status < 500) {
		return res.status(status).json({ success: false, message: 'Invalid request' });
	}
	console.error(err instanceof Error ? err.stack : err);
	res.status(500).json({ success: false, message: 'Internal server error' });
});

export default app;
