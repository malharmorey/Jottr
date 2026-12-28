import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { createUser } from '../api/auth';
import useAuth from './useAuth';
import useAlertStore from '../stores/alertStore';

const useSignup = () => {
	const navigate = useNavigate();
	const { login } = useAuth();
	const showAlert = useAlertStore((state) => state.showAlert);

	return useMutation({
		mutationFn: createUser,
		// Without this, an offline request waits in silence instead of showing an error
		networkMode: 'always',
		onSuccess: ({ authToken }) => {
			login(authToken);
			showAlert('Account created successfully!', 'success');
			void navigate('/');
		},
		onError: (error) => {
			showAlert(error.message, 'danger');
		},
	});
};

export default useSignup;
