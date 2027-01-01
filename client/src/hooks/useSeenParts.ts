import { useEffect } from 'react';
import { type AboutPart, track } from '../lib/statistics';

const isPart = (name: string | undefined): name is AboutPart =>
	name === 'start' || name === 'example' || name === 'summary' || name === 'signup';

// Tells one time for each part of the page that at least half of it was on the screen
const useSeenParts = () => {
	useEffect(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				for (const { target, isIntersecting } of entries) {
					const part = target instanceof HTMLElement ? target.dataset['part'] : undefined;
					if (!isIntersecting || !isPart(part)) continue;
					track('about part seen', { part });
					observer.unobserve(target);
				}
			},
			{ threshold: 0.5 }
		);
		document.querySelectorAll('[data-part]').forEach((element) => observer.observe(element));
		return () => observer.disconnect();
	}, []);
};

export default useSeenParts;
