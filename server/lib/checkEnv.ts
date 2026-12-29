// Only index imports this, before all modules that read a setting. So a wrong setup gives the
// full list at once, and not one name for each start.
const required = [
	'MONGO_USERNAME',
	'MONGO_PASSWORD',
	'MONGO_CLUSTER',
	'MONGO_DBNAME',
	'JWT_SECRET_KEY',
	'CLIENT_ORIGIN',
	'ANTHROPIC_API_KEY',
];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
	console.error(`Missing required env vars: ${missing.join(', ')}`);
	process.exit(1);
}
