import 'dotenv/config';
import './lib/checkEnv.ts';
import connectToMongo from './db.ts';
import app from './app.ts';

connectToMongo();
const port = process.env.PORT || 8080;

app.listen(port, (error) => {
	if (error) throw error;
	console.log(`Jottr app listening on port ${port}`);
});
