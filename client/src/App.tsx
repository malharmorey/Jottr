import { createBrowserRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { QueryClientProvider } from '@tanstack/react-query';
import AlertToaster from './Components/AlertToaster';
import NewVersion from './Components/NewVersion';
import { followOtherTabs } from './lib/login';
import { createQueryClient } from './lib/queryClient';
import { routes } from './routes';

const router = createBrowserRouter(routes);
const queryClient = createQueryClient();
followOtherTabs(queryClient);

function App() {
	return (
		<QueryClientProvider client={queryClient}>
			<AlertToaster />
			<NewVersion />
			<RouterProvider router={router} />
		</QueryClientProvider>
	);
}

export default App;
