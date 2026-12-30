import { useMutation, useQueryClient } from '@tanstack/react-query';
import { createUser } from '../api/auth';
import { startLogin } from '../lib/login';
import { track } from '../lib/statistics';
import useAlertStore from '../stores/alertStore';

const useSignup = () => {
	const queryClient = useQueryClient();
	const showAlert = useAlertStore((state) => state.showAlert);

	return useMutation({
		mutationFn: createUser,
		// Without this, an offline request waits in silence instead of showing an error
		networkMode: 'always',
		onSuccess: (user) => {
			startLogin(queryClient, user);
			track('signup');
			showAlert('Account created successfully!', 'success');
		},
		onError: (error) => {
			showAlert(error.message, 'danger');
		},
	});
};

export default useSignup;
