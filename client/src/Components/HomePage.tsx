import { lazy, Suspense } from 'react';
import { loadHome, loadPage } from '../lib/loadPage';
import { LoadingNotes } from './RequireLogin';

// React loads this page, not the router, so the notes request does not wait for it
const Home = lazy(() => loadPage(loadHome));

const HomePage = () => (
	<Suspense fallback={<LoadingNotes />}>
		<Home title='Home' />
	</Suspense>
);

export default HomePage;
