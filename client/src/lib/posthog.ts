// This version loads no code from another site, so the security headers stay strict
import posthog, { type PostHogInterface } from 'posthog-js/dist/module.no-external';
import 'posthog-js/dist/web-vitals';
import 'posthog-js/dist/exception-autocapture';
import 'posthog-js/dist/dead-clicks-autocapture';
import { createEventRules, rememberDevice } from './eventRules';

const applyRules = createEventRules();

// After a logout, the device keeps its own number and its visit, so it does not count as a new visitor
export const forgetPerson = (client: PostHogInterface) => {
	if (client.get_property('$user_state') !== 'identified') return;
	const device: unknown = client.get_property('$device_id');
	rememberDevice();
	client.reset({
		bootstrap: {
			...(typeof device === 'string' && { distinctID: device }),
			sessionID: client.get_session_id(),
		},
	});
};

export const startPosthog = (token: string, host: string, isLoggedIn: boolean) =>
	posthog.init(token, {
		api_host: host,
		persistence: 'localStorage',
		loaded: (client) => {
			// Without a login, the next visitor can be another person
			if (!isLoggedIn) forgetPerson(client);
		},
		person_profiles: 'identified_only',
		capture_pageview: 'history_change',
		// After a page change, it is still the title of the page before
		property_denylist: ['title'],
		// Only these elements, because notes are never inside them
		autocapture: { dom_event_allowlist: ['click'], element_allowlist: ['a', 'button'] },
		capture_heatmaps: true,
		capture_dead_clicks: true,
		before_send: (data) => data && applyRules(data),
		capture_performance: { web_vitals: true, web_vitals_attribution: false, network_timing: false },
		capture_exceptions: true,
		disable_external_dependency_loading: true,
		disable_session_recording: true,
		disable_surveys: true,
		advanced_disable_flags: true,
	});
