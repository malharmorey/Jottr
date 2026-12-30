import type { NextFunction, Request, Response } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import { checkSignature } from '../lib/proxySignature.ts';
import type { Failure } from '../lib/wire.ts';

const VISITOR = 'x-nf-client-connection-ip';
const secret = process.env['PROXY_SECRET'];

// Only Netlify can sign a request, so the visitor address in it is true
export const netlifyProxy = (req: Request, res: Response<Failure>, next: NextFunction) => {
	// checkEnv makes sure that the live server has the secret
	if (!secret) {
		delete req.headers[VISITOR];
		return next();
	}
	const result = checkSignature(req.header('x-nf-sign'), secret);
	if (result === 'good') return next();
	console.warn(`Request refused: signature ${result}`);
	res.status(403).json({ success: false, message: 'Request refused' });
};

export const visitorKey = (req: Request): string =>
	ipKeyGenerator(req.header(VISITOR) ?? req.ip ?? '');
