import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Routes, StaticRouter } from 'react-router';
import About from './Components/About';
import AppLayout from './Components/AppLayout';
import Login from './Components/Login';
import SignUp from './Components/SignUp';
import { meQuery } from './lib/login';
import { pages } from './lib/pages';

const queryClient = new QueryClient();
queryClient.setQueryData(meQuery.queryKey, null);

const draw = (path: string, page: ReactNode) =>
	renderToStaticMarkup(
		<QueryClientProvider client={queryClient}>
			<StaticRouter location={path}>
				<Routes>
					<Route element={<AppLayout />}>
						<Route path='*' element={page} />
					</Route>
				</Routes>
			</StaticRouter>
		</QueryClientProvider>
	);

// Only a picture until the script runs: nobody can type into it, and it sends no field
const drawForm = (path: string, page: ReactNode) =>
	draw(path, <div inert>{page}</div>).replace(/ name="[^"]*"/g, '');

// The build puts these into the HTML files, so each page shows something before the script runs
export const firstViews = {
	about: draw('/about', <About title={pages['/about'].title} />),
	login: drawForm('/login', <Login title={pages['/login'].title} />),
	signup: drawForm('/signup', <SignUp title={pages['/signup'].title} />),
	// Only the top bar, because these pages depend on the user or on the address
	other: draw('/', null),
};
