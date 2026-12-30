import type { RouteObject } from 'react-router';
import About from './Components/About';
import AppLayout from './Components/AppLayout';
import Home from './Components/Home';
import Login from './Components/Login';
import { RequireLogin, RequireLogout } from './Components/RequireLogin';
import RouteError from './Components/RouteError';
import SignUp from './Components/SignUp';

const title = 'Jottr | AI-powered notes';

export const routes: RouteObject[] = [
	{
		element: <AppLayout />,
		children: [
			{
				errorElement: <RouteError />,
				children: [
					{
						element: <RequireLogin />,
						children: [{ index: true, element: <Home title='Home' /> }],
					},
					{
						element: <RequireLogout />,
						children: [
							{ path: 'login', element: <Login title={title} /> },
							{ path: 'signup', element: <SignUp title={title} /> },
						],
					},
					{ path: 'about', element: <About title='About' /> },
					{ path: '*', element: <RouteError /> },
				],
			},
		],
	},
];
