import type { RouteObject } from 'react-router';
import AppLayout from './Components/AppLayout';
import HomePage from './Components/HomePage';
import { RequireLogin, RequireLogout } from './Components/RequireLogin';
import RouteError from './Components/RouteError';
import { loadAbout, loadLogin, loadPage, loadSignUp } from './lib/loadPage';
import { pages } from './lib/pages';

export const routes: RouteObject[] = [
	{
		element: <AppLayout />,
		children: [
			{
				errorElement: <RouteError />,
				children: [
					{
						element: <RequireLogin />,
						children: [
							{
								index: true,
								element: <HomePage />,
							},
						],
					},
					{
						element: <RequireLogout />,
						children: [
							{
								path: 'login',
								lazy: async () => {
									const { default: Login } = await loadPage(loadLogin);
									return { element: <Login title={pages['/login'].title} /> };
								},
							},
							{
								path: 'signup',
								lazy: async () => {
									const { default: SignUp } = await loadPage(loadSignUp);
									return { element: <SignUp title={pages['/signup'].title} /> };
								},
							},
						],
					},
					{
						path: 'about',
						lazy: async () => {
							const { default: About } = await loadPage(loadAbout);
							return { element: <About title={pages['/about'].title} /> };
						},
					},
					{ path: '*', element: <RouteError /> },
				],
			},
		],
	},
];
