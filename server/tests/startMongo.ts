import { MongoMemoryServer } from 'mongodb-memory-server';
import type { TestProject } from 'vitest/node';

declare module 'vitest' {
	interface ProvidedContext {
		mongoUri: string;
	}
}

// One database program for all test files, because many at the same time overload a slow computer
export default async (project: TestProject) => {
	const mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
	project.provide('mongoUri', mongod.getUri());
	return async () => {
		await mongod.stop();
	};
};
