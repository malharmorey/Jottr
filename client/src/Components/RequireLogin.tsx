import { useEffect } from 'react';
import { usePrefetchInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, Outlet } from 'react-router';
import { notesQuery } from '../hooks/notesQuery';
import { meQuery, readHint } from '../lib/login';
import useAlertStore from '../stores/alertStore';
import Shimmer from './Shimmer';

const ToLogin = () => {
	useEffect(() => {
		const { alert, showAlert } = useAlertStore.getState();
		if (!alert) showAlert('Please login first', 'danger');
	}, []);
	return <Navigate to='/login' replace />;
};

export const LoadingNotes = () => {
	// Asks for the notes together with the user, not one after the other
	usePrefetchInfiniteQuery(notesQuery(readHint() ?? ''));
	return (
		<div className='flex flex-wrap items-start' aria-label='Loading' role='status'>
			<Shimmer />
		</div>
	);
};

const NotReady = ({ onRetry }: { onRetry: () => void }) => (
	<div className='frost mx-auto my-8 max-w-md p-6 text-center font-secondary'>
		<p className='mb-4 text-[1.1rem]'>The server is not ready. Please try again.</p>
		<button type='button' className='modalBtn modalBtn-primary' onClick={onRetry}>
			Try again
		</button>
	</div>
);

export const RequireLogin = () => {
	const queryClient = useQueryClient();
	const { data: user, isError, isFetching, refetch } = useQuery(meQuery);

	const retry = () => {
		queryClient.removeQueries({ queryKey: ['notes'] });
		void refetch();
	};

	// The key gives each user a new page, so nothing of the user before stays on it
	if (user) return <Outlet key={user.id} />;
	if (user === null) return <ToLogin />;
	if (isError && !isFetching) return <NotReady onRetry={retry} />;
	return <LoadingNotes />;
};

export const RequireLogout = () => {
	const { data: user, errorUpdateCount } = useQuery(meQuery);
	if (user) return <Navigate to='/' replace />;
	// After the first answer the form stays, so typed text is never lost
	if (user === undefined && errorUpdateCount === 0) return null;
	return <Outlet />;
};
