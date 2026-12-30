import type { NextFunction, Request, Response } from 'express';
import { readCookie } from '../lib/sessionCookie.ts';
import { findSession } from '../lib/sessions.ts';
import type { AuthFailure, Failure } from '../lib/wire.ts';
import fetchuser from './fetchuser.ts';

export const LOG_IN_AGAIN: Failure = { success: false, message: 'Please log in again' };

export const requireUser = async (
	req: Request,
	res: Response<Failure | AuthFailure>,
	next: NextFunction
) => {
	const token = readCookie(req.header('cookie'));
	// Clients from before version 3 send no cookie
	if (!token) return fetchuser(req, res, next);
	const id = await findSession(token);
	if (!id) return res.status(401).json(LOG_IN_AGAIN);
	req.user = { id };
	next();
};
