import { useMutation, useQueryClient } from '@tanstack/react-query';
import { login } from '../api/auth';
import { startLogin } from '../lib/login';
import { track } from '../lib/statistics';
import useAlertStore from '../stores/alertStore';

const useLogin = () => {
	const queryClient = useQueryClient();
	const showAlert = useAlertStore((state) => state.showAlert);

	return useMutation({
		mutationFn: login,
		// Without this, an offline request waits in silence instead of showing an error
		networkMode: 'always',
		onSuccess: (user) => {
			startLogin(queryClient, user);
			track('login');
			showAlert('Successfully logged in', 'success');
		},
		onError: (error) => {
			showAlert(error.message, 'danger');
		},
	});
};

export default useLogin;
