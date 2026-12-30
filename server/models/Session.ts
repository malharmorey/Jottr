import mongoose from 'mongoose';
const { Schema } = mongoose;

const SessionSchema = new Schema({
	// The hash of the cookie, so a reader of the database can not log in with it
	_id: { type: String, required: true },
	user: { type: Schema.Types.ObjectId, ref: 'user', required: true },
	startedAt: { type: Date, required: true },
	expiresAt: { type: Date, required: true },
});

SessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
SessionSchema.index({ user: 1, expiresAt: -1 });

const Session = mongoose.model('session', SessionSchema);
export default Session;
