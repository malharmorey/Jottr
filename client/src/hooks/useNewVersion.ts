import { useQuery } from '@tanstack/react-query';

// Each build gives the main script a new name
const readVersion = (html: string) => /\/assets\/index-[\w-]+\.js/.exec(html)?.[0] ?? null;

const running = readVersion(document.head.innerHTML);

// The version on the live site if it is not the one that runs here
export const useNewVersion = () => {
	const { data: live } = useQuery({
		queryKey: ['version'],
		queryFn: async () => readVersion(await (await fetch('/', { cache: 'no-store' })).text()),
		enabled: running !== null,
		refetchInterval: 10 * 60_000,
		retry: false,
		meta: { skipGlobalError: true },
	});
	return live && live !== running ? live : null;
};
