import { useQuery } from '@tanstack/react-query';
import { meQuery } from '../lib/login';

const useAuth = () => {
	const { data: user } = useQuery(meQuery);
	return { userId: user?.id ?? '', userName: user?.name, isLoggedIn: Boolean(user) };
};

export default useAuth;
