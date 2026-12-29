import mongoose from 'mongoose';
import { requireEnv } from './lib/env.ts';

const connectToMongo = () => {
	const user = requireEnv('MONGO_USERNAME');
	const password = requireEnv('MONGO_PASSWORD');
	const cluster = requireEnv('MONGO_CLUSTER');
	const database = requireEnv('MONGO_DBNAME');

	// The browser tests give the address of a local database
	const address =
		process.env['MONGO_URI'] ??
		`mongodb+srv://${user}:${password}@${cluster}.4ggiqdc.mongodb.net/${database}`;

	mongoose
		.connect(address)
		.then(() => {
			console.log('Successfully connected to mongoDB');
		})
		.catch((err: unknown) => console.error(err));
};

export default connectToMongo;
