import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { runnerImport, type Plugin, type Rolldown } from 'vite';
import { pages } from './src/lib/pages.ts';

const SITE = 'https://jottr.app';
const ROOT = '<div id="root"></div>';

const escapeHtml = (text: string) =>
	text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

type Head = { title: string; description?: string; path?: string };

// Without a path, search engines must not list the page
export const withHead = (html: string, { title, description = '', path }: Head) => {
	const name = escapeHtml(title);
	const text = escapeHtml(description);
	const tags = path
		? [
				`<meta name="description" content="${text}" />`,
				`<link rel="canonical" href="${SITE}${path}" />`,
				'<meta property="og:type" content="website" />',
				'<meta property="og:site_name" content="Jottr" />',
				`<meta property="og:title" content="${name}" />`,
				`<meta property="og:description" content="${text}" />`,
				`<meta property="og:url" content="${SITE}${path}" />`,
				`<meta property="og:image" content="${SITE}/logo512.png" />`,
				'<meta name="twitter:card" content="summary" />',
			]
		: ['<meta name="robots" content="noindex" />'];
	return html
		.replace(/\s*<meta name="description"[^>]*>/, '')
		.replace(/<title>.*<\/title>/, () => [`<title>${name}</title>`, ...tags].join('\n\t\t'));
};

const VIEWS = {
	about: 'Create a free account',
	login: 'Password',
	signup: 'Full Name',
	other: 'Jottr',
};
type View = keyof typeof VIEWS;

const readFirstViews = async () => {
	const file = fileURLToPath(new URL('./src/firstViews.tsx', import.meta.url));
	const { module } = await runnerImport<{ firstViews?: Record<string, unknown> }>(file);
	return (view: View): string => {
		const html = module.firstViews?.[view];
		if (typeof html !== 'string' || !html.includes(VIEWS[view])) {
			throw new Error(`The first view "${view}" has no text`);
		}
		return html;
	};
};

// The browser then draws the page without a second trip for the styles
const withStyles = (html: string, bundle: Rolldown.OutputBundle) => {
	const link = /<link rel="stylesheet"[^>]*href="\/([^"]+)"[^>]*>/;
	const file = bundle[link.exec(html)?.[1] ?? ''];
	if (file?.type !== 'asset') throw new Error('The build has no style file');
	delete bundle[file.fileName];
	return html.replace(link, () => `<style>${String(file.source).trim()}</style>`);
};

// A server sends about 14 KB, and then it waits for the browser
const FIRST_TRIP = 14_000;

const preloadsFor = (bundle: Rolldown.OutputBundle, component: string, html: string) => {
	const chunks = Object.values(bundle).filter((file) => file.type === 'chunk');
	const page = chunks.find(({ facadeModuleId }) => facadeModuleId?.endsWith(`/${component}.tsx`));
	if (!page) throw new Error(`${component} has no file of its own`);
	return [page.fileName, ...page.imports]
		.filter((name) => !html.includes(name))
		.map((name) => `<link rel="modulepreload" crossorigin href="/${name}">`)
		.join('\n\t\t');
};

export const publicPages = (): Plugin => ({
	name: 'public-pages',
	apply: 'build',
	enforce: 'post',
	async generateBundle(_options, bundle) {
		const index = bundle['index.html'];
		if (index?.type !== 'asset') throw new Error('The build has no index.html');
		const html = withStyles(String(index.source), bundle);
		if (!html.includes(ROOT)) throw new Error('index.html has no #root');
		if (/<script(?![^>]*\ssrc=)/.test(html)) throw new Error('The headers refuse inline scripts');

		const firstView = await readFirstViews();
		const fill = (fileName: string, page: string, view: View) => {
			const source = page.replace(ROOT, () => `<div id="root">${firstView(view)}</div>`);
			const size = gzipSync(source).length;
			if (size > FIRST_TRIP) throw new Error(`${fileName} is too large: ${size} bytes`);
			return source;
		};
		const emit = (fileName: string, source: string) =>
			this.emitFile({ type: 'asset', fileName, source });
		const pageHtml = (path: keyof typeof pages, component: string) =>
			withHead(html, { ...pages[path], path }).replace(
				'</head>',
				() => `\t${preloadsFor(bundle, component, html)}\n\t</head>`
			);

		emit('about.html', fill('about.html', pageHtml('/about', 'About'), 'about'));
		emit('login.html', fill('login.html', pageHtml('/login', 'Login'), 'login'));
		emit('signup.html', fill('signup.html', pageHtml('/signup', 'SignUp'), 'signup'));
		const missing = withHead(html, { title: 'Jottr | Page not found' });
		emit('404.html', fill('404.html', missing, 'other'));
		// Most visitors without a login go from here to the login page
		index.source = fill('index.html', pageHtml('/', 'Login'), 'other');

		// Not "/", because it sends a visitor without a login to /login
		const addresses = ['/about', '/signup', '/login'];
		emit(
			'sitemap.xml',
			`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${addresses.map((path) => `\t<url><loc>${SITE}${path}</loc></url>`).join('\n')}
</urlset>
`
		);
	},
});
