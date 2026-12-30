import express, { type NextFunction, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.ts';
import { body } from 'express-validator';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { MemoryStore, rateLimit } from 'express-rate-limit';
import { readText } from '../lib/body.ts';
import { requireEnv } from '../lib/env.ts';
import { reportError } from '../lib/reportError.ts';
import { isDuplicateKeyError } from '../lib/errors.ts';
import { cookieFor, emptyCookie, readCookie } from '../lib/sessionCookie.ts';
import { endSession, startSession } from '../lib/sessions.ts';
import { formatMaxLengthError, maxLength, validate } from '../lib/validation.ts';
import { withUser } from '../lib/withUser.ts';
import { visitorKey } from '../middleware/netlifyProxy.ts';
import { LOG_IN_AGAIN, requireUser } from '../middleware/requireUser.ts';
import type { Failure, LoginReply, LogoutReply, MeReply, SignupReply } from '../lib/wire.ts';

const router = express.Router();

const JWT_SECRET = requireEnv('JWT_SECRET_KEY');

const EMAIL_IN_USE = 'Email already in use, Please use different Email';

// Compared when no account matches, so both kinds of failed login do the same work
const DUMMY_HASH = '$2b$10$SPe/itfPB9OIu6ewHhghjOPqFP/76d45RCVDYjmyPpTDh2kkXh7s2';

type AuthLimit = {
	windowMs: number;
	limit: number;
	message: string;
	skipSuccessfulRequests?: boolean;
	store?: MemoryStore;
};

const buildAuthLimiter = ({
	windowMs,
	limit,
	message,
	skipSuccessfulRequests = false,
	store = new MemoryStore(),
}: AuthLimit) =>
	rateLimit({
		windowMs,
		limit,
		keyGenerator: visitorKey,
		skipSuccessfulRequests,
		store,
		standardHeaders: 'draft-7',
		legacyHeaders: false,
		handler: (_req, res) => {
			res.status(429).json({ success: false, message });
		},
	});

const signupStore = new MemoryStore();

const signupLimiter = buildAuthLimiter({
	windowMs: 24 * 60 * 60 * 1000,
	limit: 5,
	store: signupStore,
	message: 'Daily signup limit reached, try again tomorrow',
});

// Only a signup counts, but a closed connection does not give a try back
const giveBackFailedTry = (req: Request, res: Response, next: NextFunction) => {
	res.on('finish', () => {
		if (res.statusCode >= 400) void signupStore.decrement(visitorKey(req));
	});
	next();
};

const failedSignupLimiter = buildAuthLimiter({
	windowMs: 15 * 60 * 1000,
	limit: 20,
	skipSuccessfulRequests: true,
	message: 'Too many failed attempts, try again in 15 minutes',
});

// Slows down a guess of the password for one account, and never locks out its owner
const accountDelay = rateLimit({
	windowMs: 15 * 60 * 1000,
	limit: 10,
	keyGenerator: (req: Request<object, unknown, unknown>) =>
		readText(req.body, 'email').toLowerCase(),
	skipSuccessfulRequests: true,
	standardHeaders: false,
	legacyHeaders: false,
	handler: (_req, _res, next) => {
		setTimeout(() => next(), 2000);
	},
});

const loginLimiter = buildAuthLimiter({
	windowMs: 15 * 60 * 1000,
	limit: 5,
	skipSuccessfulRequests: true,
	message: 'Too many failed attempts, try again in 15 minutes',
});

const logIn = async (
	req: Request<object, unknown, unknown>,
	res: Response,
	{ id, name }: { id: string; name: string }
): Promise<LoginReply> => {
	const oldToken = readCookie(req.header('cookie'));
	if (oldToken) await endSession(oldToken);
	res.append('Set-Cookie', cookieFor(await startSession(id)));
	const user = { id, name };
	return { success: true, user, authToken: jwt.sign({ user }, JWT_SECRET, { algorithm: 'HS256' }) };
};

router.post(
	'/createUser',
	failedSignupLimiter,
	signupLimiter,
	giveBackFailedTry,
	[
		body('name', 'Name should contain at least 4 characters')
			.isString()
			.bail()
			.isLength({ min: 4 })
			.custom(maxLength(50))
			.withMessage('name is too long'),
		body('email', 'Enter a valid email').isString().bail().isEmail(),
		body('password')
			.isString()
			.withMessage('Password length must be minimum 5 characters')
			.bail()
			.isLength({
				min: 5,
			})
			.withMessage('Password length must be minimum 5 characters')
			.isStrongPassword()
			.withMessage(
				'Password must contain at least 1 lowerCase, 1 upperCase, 1 number and 1 symbol'
			),
	],
	validate,
	async (req: Request<object, unknown, unknown>, res: Response<SignupReply | Failure>) => {
		try {
			const name = readText(req.body, 'name');
			const email = readText(req.body, 'email');
			const password = readText(req.body, 'password');
			if (Buffer.byteLength(password, 'utf8') > 72) {
				return res.status(400).json({
					success: false,
					message: 'Password must be 72 characters or fewer',
				});
			}
			if (await User.findOne({ email })) {
				return res.status(400).json({ success: false, message: EMAIL_IN_USE });
			}
			const salt = await bcrypt.genSalt(10);
			const encryptedPassword = await bcrypt.hash(password, salt);
			const user = await User.create({ name, email, password: encryptedPassword });
			res.json({ ...(await logIn(req, res, user)), message: 'User added successfully' });
		} catch (error) {
			if (error instanceof mongoose.Error.ValidationError) {
				const msg = formatMaxLengthError(error);
				if (msg) return res.status(400).json({ success: false, message: msg });
			}
			// The unique index in the database refuses a second account with the same email
			if (isDuplicateKeyError(error)) {
				return res.status(400).json({ success: false, message: EMAIL_IN_USE });
			}
			await reportError(error);
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	}
);

router.post(
	'/login',
	loginLimiter,
	[
		body('email', 'Enter a valid email').isString().bail().isEmail(),
		body('password').isString().withMessage('Password can not be blank'),
	],
	validate,
	accountDelay,
	async (req: Request<object, unknown, unknown>, res: Response<LoginReply | Failure>) => {
		try {
			const email = readText(req.body, 'email');
			const password = readText(req.body, 'password');
			const user = await User.findOne({ email });
			const passwordMatches = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
			if (!user || !passwordMatches) {
				return res.status(400).json({
					success: false,
					message: 'Incorrect email or password',
				});
			}
			res.json(await logIn(req, res, user));
		} catch (error) {
			await reportError(error);
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	}
);

router.get(
	'/me',
	requireUser,
	withUser<MeReply | Failure>(async (_req, res, { id }) => {
		const user = await User.findById(id);
		if (!user) return res.status(401).json(LOG_IN_AGAIN);
		res.json({ success: true, user: { id, name: user.name } });
	})
);

router.post('/logout', async (req: Request, res: Response<LogoutReply>) => {
	const token = readCookie(req.header('cookie'));
	res.append('Set-Cookie', emptyCookie);
	if (token) await endSession(token);
	res.json({ success: true });
});

export default router;
