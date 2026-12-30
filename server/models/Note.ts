import mongoose, { type HydratedDocument, type InferSchemaType } from 'mongoose';
const { Schema } = mongoose;

const NotesSchema = new Schema({
	user: {
		type: mongoose.Schema.Types.ObjectId,
		ref: 'user',
	},
	title: {
		type: String,
		required: true,
		maxlength: 200,
	},
	description: {
		type: String,
		required: true,
		maxlength: 10000,
	},
	tag: {
		type: String,
		default: 'General',
		// an old or an API-made note can hold null
		required: false,
		maxlength: 60,
	},
	date: {
		type: Date,
		default: Date.now,
	},
});

NotesSchema.index({ user: 1, _id: -1 });
NotesSchema.index({ user: 1, date: -1, _id: -1 });

export type NoteDocument = HydratedDocument<InferSchemaType<typeof NotesSchema>>;

const Note = mongoose.model('note', NotesSchema);
export default Note;
