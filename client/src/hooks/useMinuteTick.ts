import { useSyncExternalStore } from 'react';

const MINUTE = 60_000;

const subscribe = (onChange: () => void) => {
	const timer = setInterval(onChange, MINUTE);
	window.addEventListener('focus', onChange);
	document.addEventListener('visibilitychange', onChange);
	return () => {
		clearInterval(timer);
		window.removeEventListener('focus', onChange);
		document.removeEventListener('visibilitychange', onChange);
	};
};

const currentMinute = () => Math.floor(Date.now() / MINUTE);

const useMinuteTick = () => useSyncExternalStore(subscribe, currentMinute);

export default useMinuteTick;
