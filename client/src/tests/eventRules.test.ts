import { createEventRules, rememberDevice } from '../lib/eventRules';

const event = (name: string, properties: Record<string, unknown> = {}) => ({
	event: name,
	properties,
});

const setVisible = (visible: boolean) => {
	vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visible ? 'visible' : 'hidden');
	document.dispatchEvent(new Event('visibilitychange'));
};
const wait = (seconds: number) => vi.advanceTimersByTime(seconds * 1000);

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['performance'] });
});

describe('the reading time', () => {
	it('counts only while the page is on the screen, and starts again for each page', () => {
		const apply = createEventRules();
		apply(event('$pageview'));
		wait(10);
		setVisible(false);
		wait(500);
		setVisible(true);
		wait(5);
		const next = apply(event('$pageview', { $prev_pageview_duration: 515 }));
		expect(next.properties['$prev_pageview_duration']).toBe(15);

		wait(3);
		setVisible(false);
		wait(60);
		const leave = apply(event('$pageleave', { $prev_pageview_duration: 63 }));
		expect(leave.properties['$prev_pageview_duration']).toBe(3);
	});

	it('is not added to an event without it', () => {
		const apply = createEventRules();
		expect(apply(event('$pageview')).properties).not.toHaveProperty('$prev_pageview_duration');
	});
});

describe('a click that does nothing', () => {
	it.each(['$dead_click', '$dead_swipe', '$rageclick'])('sends no text with %s', (name) => {
		const secret = 'Secret of Alice';
		const { properties } = createEventRules()(
			event(name, {
				$el_text: secret,
				$elements_chain: `p:text="${secret}"`,
				$external_click_target_url: `https://x.test/${secret}`,
				$elements: [
					{ tag_name: 'p', $el_text: secret, attr__title: secret, nth_child: 2, nth_of_type: 1 },
					{ tag_name: 'div', classes: ['frost'], attr__class: 'frost', text: secret },
				],
				$pathname: '/',
			})
		);
		expect(JSON.stringify(properties)).not.toContain(secret);
		expect(properties).toMatchObject({
			$pathname: '/',
			$elements: [
				{ tag_name: 'p', nth_child: 2, nth_of_type: 1 },
				{ tag_name: 'div', attr__class: 'frost' },
			],
		});
	});

	it('leaves normal clicks as they are', () => {
		const click = event('$autocapture', { $el_text: 'Save' });
		expect(createEventRules()(click).properties).toMatchObject({ $el_text: 'Save' });
	});
});

describe('a login', () => {
	const login = () => createEventRules()(event('$identify', { $anon_distinct_id: 'device' }));

	it('joins the visits before the first login, but never two users of one device', () => {
		expect(login().properties).toHaveProperty('$anon_distinct_id');
		expect(login().properties).not.toHaveProperty('$anon_distinct_id');
	});

	it('joins nothing on a device that had a user before', () => {
		rememberDevice();
		expect(login().properties).not.toHaveProperty('$anon_distinct_id');
	});
});

describe('the internet type', () => {
	afterEach(() => void Reflect.deleteProperty(navigator, 'connection'));

	it('goes with each event when the browser knows it', () => {
		Object.defineProperty(navigator, 'connection', {
			value: { effectiveType: '3g' },
			configurable: true,
		});
		expect(createEventRules()(event('login')).properties).toEqual({ connection: '3g' });
	});

	it('is left out in other browsers', () => {
		expect(createEventRules()(event('login')).properties).toEqual({});
	});
});
