import type { NextFunction, Request, Response } from 'express';
import { requireEnv } from '../lib/env.ts';
import type { Failure } from '../lib/wire.ts';

const ORIGIN = requireEnv('CLIENT_ORIGIN');
const READING = ['GET', 'HEAD', 'OPTIONS'];

// Another site can make a browser send the cookie, but not our origin
export const sameOrigin = (req: Request, res: Response<Failure>, next: NextFunction) => {
	if (READING.includes(req.method) || req.header('origin') === ORIGIN) return next();
	res.status(403).json({ success: false, message: 'Request refused' });
};
