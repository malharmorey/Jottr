import type { NextFunction, Request, Response } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import { checkSignature } from '../lib/proxySignature.ts';

const VISITOR = 'x-nf-client-connection-ip';
const secret = process.env['PROXY_SECRET'];

// Without a good signature, anybody can write a false visitor address
export const netlifyProxy = (req: Request, _res: Response, next: NextFunction) => {
	const result = secret ? checkSignature(req.header('x-nf-sign'), secret) : null;
	if (result !== 'good') delete req.headers[VISITOR];
	if (result && result !== 'good') console.warn(`Request without Netlify: signature ${result}`);
	next();
};

export const visitorKey = (req: Request): string =>
	ipKeyGenerator(req.header(VISITOR) ?? req.ip ?? '');
