import mongoose, { type Types } from 'mongoose';
const { Schema } = mongoose;

const UserSchema = new Schema({
	name: {
		type: String,
		required: true,
		maxlength: 50,
	},
	email: {
		type: String,
		required: true,
		maxlength: 254,
		lowercase: true,
		unique: true,
	},
	password: {
		type: String,
		required: true,
	},
	date: {
		type: Date,
		default: Date.now,
	},
});
// The token holds the id as text. Mongoose accepts both forms in a query.
export type UserId = string | Types.ObjectId;

const User = mongoose.model('user', UserSchema);
export default User;
