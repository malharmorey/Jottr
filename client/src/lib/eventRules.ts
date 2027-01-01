import { isRecord, isUnknownArray } from './guards';

type StatisticsData = { event: string; properties: Record<string, unknown> };

// These can come from a click on a note, so only the kind and the place of the element may go out
const CLICKS_ON_ANYTHING = ['$dead_click', '$dead_swipe', '$rageclick'];
const SAFE_DETAILS = ['tag_name', 'attr__class', 'classes', 'nth_child', 'nth_of_type', 'order'];
const TEXT_FIELDS = ['$el_text', '$elements_chain', '$external_click_target_url'];

const withoutText = (properties: Record<string, unknown>) => {
	const elements = properties['$elements'];
	const safe = Object.entries(properties).filter(([name]) => !TEXT_FIELDS.includes(name));
	return {
		...Object.fromEntries(safe),
		$elements: (isUnknownArray(elements) ? elements : [])
			.filter(isRecord)
			.map((element) =>
				Object.fromEntries(Object.entries(element).filter(([name]) => SAFE_DETAILS.includes(name)))
			),
	};
};

// Safari and Firefox do not know it
const readConnection = () => {
	const connection: unknown = Reflect.get(navigator, 'connection');
	const type = isRecord(connection) ? connection['effectiveType'] : undefined;
	return typeof type === 'string' ? { connection: type } : {};
};

const KNOWN_DEVICE = 'known-device';
export const rememberDevice = () => localStorage.setItem(KNOWN_DEVICE, 'yes');

// The first login joins the visits before it. A later login can be another person.
const joinOnce = ({ $anon_distinct_id: visits, ...properties }: Record<string, unknown>) => {
	if (localStorage.getItem(KNOWN_DEVICE)) return properties;
	rememberDevice();
	return { ...properties, $anon_distinct_id: visits };
};

const DURATION = '$prev_pageview_duration';

export const createEventRules = () => {
	let visibleTime = 0;
	let visibleSince = performance.now();
	let isVisible = document.visibilityState === 'visible';

	const countVisibleTime = () => {
		const now = performance.now();
		if (isVisible) visibleTime += now - visibleSince;
		visibleSince = now;
		isVisible = document.visibilityState === 'visible';
	};
	document.addEventListener('visibilitychange', countVisibleTime);

	const readingTime = () => {
		countVisibleTime();
		const seconds = Math.round(visibleTime / 100) / 10;
		visibleTime = 0;
		return seconds;
	};

	return <Data extends StatisticsData>(data: Data): Data => {
		let properties = { ...data.properties };
		if (CLICKS_ON_ANYTHING.includes(data.event)) properties = withoutText(properties);
		if (data.event === '$identify') properties = joinOnce(properties);
		if (data.event === '$pageview' || data.event === '$pageleave') {
			const seconds = readingTime();
			if (DURATION in properties) properties[DURATION] = seconds;
		}
		return { ...data, properties: { ...properties, ...readConnection() } };
	};
};
