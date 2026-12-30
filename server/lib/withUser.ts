import type { NextFunction, Request, Response } from 'express';
import type { LoggedInUser } from '../middleware/requireUser.ts';

type Params = Record<string, string | string[]>;

type UserRequest<Reply> = Request<Params, Reply, unknown>;

type UserHandler<Reply> = (
	req: UserRequest<Reply>,
	res: Response<Reply>,
	user: LoggedInUser
) => Promise<unknown>;

export const withUser =
	<Reply>(handler: UserHandler<Reply>) =>
	async (req: UserRequest<Reply>, res: Response<Reply>, next: NextFunction) => {
		if (!req.user) return next(new Error('withUser needs requireUser before it'));
		await handler(req, res, req.user);
	};
