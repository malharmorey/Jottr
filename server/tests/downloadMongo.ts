import { MongoBinary } from 'mongodb-memory-server';

// Without this, all test files start the first download together and break it
export default async () => {
	await MongoBinary.getPath();
};
