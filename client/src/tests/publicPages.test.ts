import type { RouteObject } from 'react-router';
import { withHead } from '../../publicPages';
import { pages } from '../lib/pages';
import { routes } from '../routes';

const html = `<head>
		<meta name="description" content="old" />
		<title>Old</title>
	</head>`;

const pathsOf = (list: RouteObject[]): string[] =>
	list.flatMap((route) => [
		...(route.index ? ['/'] : route.path ? [`/${route.path}`] : []),
		...pathsOf(route.children ?? []),
	]);

describe('the pages of the live site', () => {
	it('have an entry for each route, because an address without a file gives 404', () => {
		const paths = pathsOf(routes).filter((path) => path !== '/*');
		expect(paths.toSorted()).toEqual(Object.keys(pages).toSorted());
	});

	it('get their own head, and special characters stay text', () => {
		const head = withHead(html, { title: 'A & "B" <c>', description: '$& "x"', path: '/about' });
		expect(head).toContain('<title>A &amp; &quot;B&quot; &lt;c&gt;</title>');
		expect(head).toContain('<meta name="description" content="$&amp; &quot;x&quot;" />');
		expect(head).toContain('<link rel="canonical" href="https://jottr.app/about" />');
		expect(head).not.toContain('old');
		expect(head).not.toContain('noindex');
	});

	it('hide the page for unknown addresses from search engines', () => {
		const head = withHead(html, { title: 'Not found' });
		expect(head).toContain('noindex');
		expect(head).not.toContain('canonical');
	});
});
