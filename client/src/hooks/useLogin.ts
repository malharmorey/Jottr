import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { login as loginRequest } from '../api/auth';
import useAuth from './useAuth';
import { track } from '../lib/statistics';
import useAlertStore from '../stores/alertStore';

const useLogin = () => {
	const navigate = useNavigate();
	const { login } = useAuth();
	const showAlert = useAlertStore((state) => state.showAlert);

	return useMutation({
		mutationFn: loginRequest,
		// Without this, an offline request waits in silence instead of showing an error
		networkMode: 'always',
		onSuccess: ({ authToken }) => {
			login(authToken);
			track('login');
			showAlert('Successfully logged in', 'success');
			void navigate('/');
		},
		onError: (error) => {
			showAlert(error.message, 'danger');
		},
	});
};

export default useLogin;
