import type { User } from '../api/auth';

type StatisticsEvent =
	| 'signup'
	| 'login'
	| 'logout'
	| 'user menu opened'
	| 'note created'
	| 'note edited'
	| 'note deleted'
	| 'undo used'
	| 'search used'
	| 'summary made'
	| 'summary failed'
	| 'page not found'
	| 'about part seen';

export type AboutPart = 'start' | 'example' | 'summary' | 'signup';

const { VITE_POSTHOG_HOST: host, VITE_POSTHOG_TOKEN: token } = import.meta.env;

const pageLoaded = () =>
	new Promise<void>((resolve) => {
		if (document.readyState === 'complete') resolve();
		else window.addEventListener('load', () => resolve(), { once: true });
	});

const start = async (posthogToken: string, posthogHost: string) => {
	await pageLoaded();
	const { forgetPerson, startPosthog } = await import('./posthog');
	const isLoggedIn = localStorage.getItem('user') !== null;
	return { forgetPerson, posthog: startPosthog(posthogToken, posthogHost, isLoggedIn) };
};

type Client = Awaited<ReturnType<typeof start>>;

// Only the live build has these settings, so tests and local work send nothing
const client = host && token ? start(token, host) : undefined;
client?.catch(() => {});

const send = (action: (posthog: Client['posthog']) => void) => {
	// statistics must never break the app
	client?.then(({ posthog }) => action(posthog)).catch(() => {});
};

export const track = (event: StatisticsEvent, details?: { part: AboutPart }) =>
	send((posthog) => posthog.capture(event, details));

export const reportError = (error: unknown) => send((posthog) => posthog.captureException(error));

export const identifyUser = ({ id, name }: User) =>
	send((posthog) => posthog.identify(id, { name }));

export const forgetUser = () => {
	client?.then(({ forgetPerson, posthog }) => forgetPerson(posthog)).catch(() => {});
};
