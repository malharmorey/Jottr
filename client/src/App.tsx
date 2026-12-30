import type { DataRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import AlertToaster from './Components/AlertToaster';
import NewVersion from './Components/NewVersion';

type AppProps = { queryClient: QueryClient; router: DataRouter };

function App({ queryClient, router }: AppProps) {
	return (
		<QueryClientProvider client={queryClient}>
			<AlertToaster />
			<NewVersion />
			<RouterProvider router={router} />
		</QueryClientProvider>
	);
}

export default App;
