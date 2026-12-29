import express, { type Request, type Response } from 'express';
import mongoose from 'mongoose';
import User from '../models/User.ts';
import { body } from 'express-validator';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { readText } from '../lib/body.ts';
import { requireEnv } from '../lib/env.ts';
import { isDuplicateKeyError } from '../lib/errors.ts';
import { formatMaxLengthError, maxLength, validate } from '../lib/validation.ts';
import type { Failure, LoginReply, SignupReply } from '../lib/wire.ts';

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
	skipFailedRequests?: boolean;
};

const buildAuthLimiter = ({
	windowMs,
	limit,
	message,
	skipSuccessfulRequests = false,
	skipFailedRequests = false,
}: AuthLimit) =>
	rateLimit({
		windowMs,
		limit,
		skipSuccessfulRequests,
		skipFailedRequests,
		standardHeaders: 'draft-7',
		legacyHeaders: false,
		handler: (_req, res) => {
			res.status(429).json({ success: false, message });
		},
	});

const signupLimiter = buildAuthLimiter({
	windowMs: 24 * 60 * 60 * 1000,
	limit: 5,
	skipFailedRequests: true,
	message: 'Daily signup limit reached, try again tomorrow',
});

const loginLimiter = buildAuthLimiter({
	windowMs: 15 * 60 * 1000,
	limit: 5,
	skipSuccessfulRequests: true,
	message: 'Too many failed attempts, try again in 15 minutes',
});

//---------------------------------ROUTE 1---------------------------------
// Creating a user using : POST "api/auth/createUser". No login required
router.post(
	'/createUser',
	signupLimiter,
	[
		//Validating the input from user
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
			//Checking if user with same email already exist
			if (await User.findOne({ email })) {
				return res.status(400).json({ success: false, message: EMAIL_IN_USE });
			}
			//Hashing the new user password before storing it to our DB
			const salt = await bcrypt.genSalt(10);
			const encryptedPassword = await bcrypt.hash(password, salt);
			//Creating a new user
			const user = await User.create({ name, email, password: encryptedPassword });
			//Sending signed Auth-Token as a response
			const data = {
				user: {
					id: user.id,
					name: user.name,
				},
			};
			const authToken = jwt.sign(data, JWT_SECRET, { algorithm: 'HS256' });
			res.json({ success: true, authToken, message: 'User added successfully' });
		} catch (error) {
			if (error instanceof mongoose.Error.ValidationError) {
				const msg = formatMaxLengthError(error);
				if (msg) return res.status(400).json({ success: false, message: msg });
			}
			// Two signups at the same moment both pass the check above; the unique index stops one
			if (isDuplicateKeyError(error)) {
				return res.status(400).json({ success: false, message: EMAIL_IN_USE });
			}
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	}
);

//----------------------------------ROUTE 2---------------------------------
// Authenticating a user using : POST "api/auth/login". No login required
router.post(
	'/login',
	loginLimiter,
	[
		//Validating the input from user
		body('email', 'Enter a valid email').isString().bail().isEmail(),
		body('password').isString().withMessage('Password can not be blank'),
	],
	validate,
	async (req: Request<object, unknown, unknown>, res: Response<LoginReply | Failure>) => {
		try {
			const email = readText(req.body, 'email');
			const password = readText(req.body, 'password');
			const user = await User.findOne({ email });
			//Verifying the user password input
			const passwordMatches = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
			if (!user || !passwordMatches) {
				return res.status(400).json({
					success: false,
					message: 'Incorrect email or password',
				});
			}
			//Sending signed Auth-Token as a response
			const data = {
				user: {
					id: user.id,
					name: user.name,
				},
			};
			const authToken = jwt.sign(data, JWT_SECRET, { algorithm: 'HS256' });
			res.json({ success: true, authToken });
		} catch {
			res.status(500).json({ success: false, message: 'Internal server error' });
		}
	}
);

export default router;
