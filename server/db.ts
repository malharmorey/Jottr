import mongoose from 'mongoose';
import { requireEnv } from './lib/env.ts';

const connectToMongo = () => {
	const user = requireEnv('MONGO_USERNAME');
	const password = requireEnv('MONGO_PASSWORD');
	const cluster = requireEnv('MONGO_CLUSTER');
	const database = requireEnv('MONGO_DBNAME');

	mongoose
		.connect(`mongodb+srv://${user}:${password}@${cluster}.4ggiqdc.mongodb.net/${database}`)
		.then(() => {
			console.log('Successfully connected to mongoDB');
		})
		.catch((err: unknown) => console.error(err));
};

export default connectToMongo;
