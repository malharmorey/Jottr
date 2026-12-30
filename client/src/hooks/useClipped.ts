import { useLayoutEffect, useRef, useState } from 'react';

// Tells if a text is longer than its box. While the text is open, the last answer stays.
const useClipped = (text: string, isOpen: boolean) => {
	const ref = useRef<HTMLParagraphElement>(null);
	const [isClipped, setIsClipped] = useState(false);

	useLayoutEffect(() => {
		const element = ref.current;
		if (!element || isOpen) return;
		const measure = () => setIsClipped(element.scrollHeight > element.clientHeight + 1);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [text, isOpen]);

	return { ref, isClipped };
};

export default useClipped;
