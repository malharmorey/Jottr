import type { Types } from 'mongoose';
import { startSession } from '../lib/sessions.ts';

// The cookie of a logged-in user, for a test that needs no real login
export const loginOf = async (id: Types.ObjectId | string) =>
	`id=${await startSession(id.toString())}`;
