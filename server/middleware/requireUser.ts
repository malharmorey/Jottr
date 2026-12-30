import type { NextFunction, Request, Response } from 'express';
import { readCookie } from '../lib/sessionCookie.ts';
import { findSession } from '../lib/sessions.ts';
import type { Failure } from '../lib/wire.ts';

export type LoggedInUser = { id: string };

declare module 'express-serve-static-core' {
	interface Request {
		user?: LoggedInUser;
	}
}

export const LOG_IN_AGAIN: Failure = { success: false, message: 'Please log in again' };

export const requireUser = async (req: Request, res: Response<Failure>, next: NextFunction) => {
	const token = readCookie(req.header('cookie'));
	const id = token && (await findSession(token));
	if (!id) return res.status(401).json(LOG_IN_AGAIN);
	req.user = { id };
	next();
};
