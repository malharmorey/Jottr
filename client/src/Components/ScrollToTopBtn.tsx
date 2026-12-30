import { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowUp } from '@fortawesome/free-solid-svg-icons';

function ScrollToTopBtn() {
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		const onScroll = () => setVisible(window.scrollY >= 100);
		window.addEventListener('scroll', onScroll);
		return () => window.removeEventListener('scroll', onScroll);
	}, []);

	return (
		<button
			className={`fixed bottom-26 right-8 z-100 flex h-[4.1rem] w-[4.1rem] transform-gpu cursor-pointer items-center justify-center rounded-full border border-frost-border bg-frost shadow-edge text-[1.8rem] font-bold tracking-[-0.24px] text-white backdrop-blur-[7px] backdrop-saturate-191 transition-[opacity,translate] duration-350 ease-pro will-change-[opacity,translate] ${
				visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'
			}`}
			onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
			aria-label='Scroll to top'
		>
			<FontAwesomeIcon icon={faArrowUp} widthAuto />
		</button>
	);
}

export default ScrollToTopBtn;
