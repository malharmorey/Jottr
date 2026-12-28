import type { NextFunction, Request, Response } from 'express';
import type { AuthUser } from '../middleware/fetchuser.ts';
import type { AuthFailure } from './wire.ts';

type Params = Record<string, string | string[]>;

// The body is unknown until a route reads it with lib/body
type UserRequest<Reply> = Request<Params, Reply | AuthFailure, unknown>;

type UserHandler<Reply> = (
	req: UserRequest<Reply>,
	res: Response<Reply | AuthFailure>,
	user: AuthUser
) => Promise<unknown>;

// For routes behind fetchuser: gives the handler a user that is always there
export const withUser =
	<Reply>(handler: UserHandler<Reply>) =>
	async (req: UserRequest<Reply>, res: Response<Reply | AuthFailure>, next: NextFunction) => {
		if (!req.user) return next(new Error('withUser needs fetchuser before it'));
		await handler(req, res, req.user);
	};
