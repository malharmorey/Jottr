// This version loads no code from another site, so the security headers stay strict
import posthog from 'posthog-js/dist/module.no-external';
import 'posthog-js/dist/web-vitals';
import 'posthog-js/dist/exception-autocapture';

export const startPosthog = (token: string, host: string) =>
	posthog.init(token, {
		api_host: host,
		persistence: 'localStorage',
		person_profiles: 'identified_only',
		capture_pageview: 'history_change',
		// Only these elements, because notes are never inside them
		autocapture: { dom_event_allowlist: ['click'], element_allowlist: ['a', 'button'] },
		capture_heatmaps: true,
		capture_performance: { web_vitals: true, network_timing: false },
		capture_exceptions: true,
		disable_external_dependency_loading: true,
		disable_session_recording: true,
		disable_surveys: true,
		advanced_disable_flags: true,
	});
