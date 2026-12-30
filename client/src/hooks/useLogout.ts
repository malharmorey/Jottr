import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { logout } from '../api/auth';
import { logOut } from '../lib/login';
import { track } from '../lib/statistics';
import useAlertStore from '../stores/alertStore';
import { flushPendingDelete } from '../stores/pendingDelete';

const useLogout = () => {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const showAlert = useAlertStore((state) => state.showAlert);

	return useMutation({
		mutationFn: async () => {
			if (!(await flushPendingDelete())) throw new Error('Your note was not deleted. Try again.');
			await logout();
		},
		networkMode: 'always',
		onSuccess: () => {
			track('logout');
			logOut(queryClient);
			showAlert('Logged out successfully', 'success');
			void navigate('/login');
		},
		// Only the server can end the login, so the page must not say more than it knows
		onError: (error) => {
			showAlert(error.message, 'danger');
		},
	});
};

export default useLogout;
