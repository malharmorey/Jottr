import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { inject } from 'vitest';

export const connectTestDb = async () => {
	// Its own database for each test file
	await mongoose.connect(inject('mongoUri'), { dbName: randomUUID() });
	// build the declared indexes (SummaryUsage's unique {user, day} guards the quota)
	await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
};

export const clearTestDb = async () => {
	await Promise.all(
		Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({}))
	);
};

export const disconnectTestDb = () => mongoose.disconnect();
