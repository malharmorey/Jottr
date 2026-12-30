// Import this before all modules that read a setting, to get the full list at once
const required = [
	'MONGO_USERNAME',
	'MONGO_PASSWORD',
	'MONGO_CLUSTER',
	'MONGO_DBNAME',
	'CLIENT_ORIGIN',
	'ANTHROPIC_API_KEY',
	// Google Cloud sets K_SERVICE
	...(process.env['K_SERVICE'] ? ['PROXY_SECRET'] : []),
];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
	console.error(`Missing required env vars: ${missing.join(', ')}`);
	process.exit(1);
}
