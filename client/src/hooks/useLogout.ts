import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { logout } from '../api/auth';
import { endLogin } from '../lib/login';
import { track } from '../lib/statistics';
import useAlertStore from '../stores/alertStore';
import useNoteModalStore from '../stores/noteModalStore';
import { flushPendingDelete } from '../stores/pendingDelete';

const useLogout = () => {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const showAlert = useAlertStore((state) => state.showAlert);

	return useMutation({
		mutationFn: async () => {
			await flushPendingDelete();
			await logout();
		},
		networkMode: 'always',
		onSuccess: () => {
			track('logout');
			useNoteModalStore.getState().close();
			endLogin(queryClient);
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
