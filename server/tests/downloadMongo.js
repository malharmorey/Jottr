import { MongoBinary } from 'mongodb-memory-server';

// Runs one time before all tests. Without it, the test files all start the first download
// together and disturb each other.
export default async () => {
	await MongoBinary.getPath();
};
