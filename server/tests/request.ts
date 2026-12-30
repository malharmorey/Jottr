import type { Express } from 'express';
import supertest from 'supertest';

// Sends each request as our own page does
const request = (app: Express) =>
	supertest.agent(app).set('Origin', process.env['CLIENT_ORIGIN'] ?? '');

export default request;
