import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import { createBrowserRouter } from 'react-router';
import './StyleSheets/index.css';
import App from './App';
import { loadAllPages, loadHome, loadUserMenu } from './lib/loadPage';
import { followOtherTabs, readHint } from './lib/login';
import { createQueryClient } from './lib/queryClient';
import { routes } from './routes';

const container = document.getElementById('root');
if (!container) throw new Error('index.html has no #root');
const root = ReactDOM.createRoot(container);

if (readHint()) void Promise.allSettled([loadHome(), loadUserMenu()]);
const router = createBrowserRouter(routes);
const queryClient = createQueryClient();
followOtherTabs(queryClient);

const draw = () => {
	root.render(
		<StrictMode>
			<App queryClient={queryClient} router={router} />
		</StrictMode>
	);
};

// Waits for the page file, because the first draw removes the ready text of about.html
if (router.state.initialized) draw();
else {
	const stop = router.subscribe(({ initialized }) => {
		if (!initialized) return;
		stop();
		draw();
	});
}

window.addEventListener('load', loadAllPages, { once: true });
