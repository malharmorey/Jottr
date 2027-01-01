export class FakeMediaQueryList extends EventTarget implements MediaQueryList {
	readonly media: string;
	readonly matches: boolean;
	onchange = null;

	constructor(media: string, matches = false) {
		super();
		this.media = media;
		this.matches = matches;
	}
	addListener() {}
	removeListener() {}
}

export class FakeResizeObserver implements ResizeObserver {
	observe() {}
	unobserve() {}
	disconnect() {}
}

export class FakeIntersectionObserver implements IntersectionObserver {
	static all: FakeIntersectionObserver[] = [];

	readonly root = null;
	readonly rootMargin = '0px';
	readonly scrollMargin = '0px';
	readonly thresholds = [0];
	readonly #callback: IntersectionObserverCallback;

	constructor(callback: IntersectionObserverCallback) {
		this.#callback = callback;
		FakeIntersectionObserver.all.push(this);
	}
	readonly #gone = new Set<Element>();
	observe() {}
	unobserve(target: Element) {
		this.#gone.add(target);
	}
	disconnect() {}
	takeRecords() {
		return [];
	}

	show(target: Element = document.body) {
		if (this.#gone.has(target)) return;
		const rect = target.getBoundingClientRect();
		const entry: IntersectionObserverEntry = {
			target,
			isIntersecting: true,
			intersectionRatio: 1,
			boundingClientRect: rect,
			intersectionRect: rect,
			rootBounds: null,
			time: 0,
		};
		this.#callback([entry], this);
	}
}

export class FakeAnimation extends EventTarget implements Animation {
	currentTime = null;
	effect = null;
	id = '';
	oncancel = null;
	onfinish = null;
	onremove = null;
	readonly overallProgress = null;
	readonly pending = false;
	readonly playState = 'finished';
	playbackRate = 1;
	readonly replaceState = 'active';
	startTime = null;
	timeline = null;
	readonly ready: Promise<Animation> = Promise.resolve(this);
	readonly finished: Promise<Animation> = Promise.resolve(this);
	cancel() {}
	commitStyles() {}
	finish() {}
	pause() {}
	persist() {}
	play() {}
	reverse() {}
	updatePlaybackRate() {}
}
