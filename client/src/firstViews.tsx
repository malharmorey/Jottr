import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Route, Routes, StaticRouter } from 'react-router';
import About from './Components/About';
import AppLayout from './Components/AppLayout';
import { meQuery } from './lib/login';
import { pages } from './lib/pages';

const queryClient = new QueryClient();
queryClient.setQueryData(meQuery.queryKey, null);

// The build puts this text into about.html, so the page has content before the script runs
export const aboutHtml = renderToStaticMarkup(
	<QueryClientProvider client={queryClient}>
		<StaticRouter location='/about'>
			<Routes>
				<Route element={<AppLayout />}>
					<Route path='about' element={<About title={pages['/about'].title} />} />
				</Route>
			</Routes>
		</StaticRouter>
	</QueryClientProvider>
);
