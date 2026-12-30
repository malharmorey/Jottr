import { lazy, Suspense, useState } from 'react';
import { loadHome, loadPage, readHome } from '../lib/loadPage';
import { LoadingNotes } from './RequireLogin';

// React loads this page, not the router, so the notes request does not wait for it
const LazyHome = lazy(() => loadPage(loadHome));

const HomePage = () => {
	// "lazy" waits 0.3 s also for a file that is already here
	const [Home] = useState(() => readHome() ?? LazyHome);
	return (
		<Suspense fallback={<LoadingNotes />}>
			<Home title='Home' />
		</Suspense>
	);
};

export default HomePage;
