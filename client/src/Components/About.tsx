import { useEffect, useState } from 'react';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { Link } from 'react-router';
import useSeenParts from '../hooks/useSeenParts';
import type { AboutPart } from '../lib/statistics';

const WandIcon = ({ className }: { className: string }) => (
	<svg viewBox='0 0 24 24' className={className} aria-hidden='true'>
		<line
			x1='4'
			y1='20'
			x2='14.5'
			y2='9.5'
			stroke='currentColor'
			strokeWidth='2.4'
			strokeLinecap='round'
		/>
		<path
			fill='currentColor'
			d='M17.5 2.8l.95 2.25 2.25.95-2.25.95L17.5 9.2l-.95-2.25-2.25-.95 2.25-.95L17.5 2.8z'
		/>
		<path fill='currentColor' d='M7 2l.6 1.4L9 4l-1.4.6L7 6l-.6-1.4L5 4l1.4-.6L7 2z' />
		<path
			fill='currentColor'
			d='M20.5 11l.55 1.3 1.3.55-1.3.55L20.5 14.7l-.55-1.3-1.3-.55 1.3-.55L20.5 11z'
		/>
	</svg>
);

const SUMMARIES = [
	"Diya's birthday is a small family lunch at home Saturday, gulab jamun over cake. To do: call Nani, order sweets, get balloons, find a gift.",
	"Hosting Diya's birthday lunch Saturday with close family. Action items: Nani, sweets, balloons, and a gift she'll love.",
	'Saturday: an intimate birthday lunch for Diya at home. Still pending: call Nani, order sweets, buy balloons, sort the gift.',
	"Plan for Diya's birthday: family lunch at home Saturday, gulab jamun not cake. Left to do: Nani, sweets, balloons, gift.",
	"Diya's birthday Saturday is a quiet family lunch. Remaining tasks: ring Nani, order the sweets, grab balloons, choose a gift.",
	"A small home lunch for Diya's birthday Saturday. To finish: call Nani, order sweets, pick up balloons, and find a gift.",
];

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const part = (name: AboutPart) => ({ 'data-part': name });

type AboutProps = { title: string };

const About = ({ title }: AboutProps) => {
	useDocumentTitle(title);
	useSeenParts();
	const [phase, setPhase] = useState<'idle' | 'loading' | 'done'>('idle');
	const [index, setIndex] = useState(0);

	const pickNext = () =>
		setIndex((prev) => {
			let next = Math.floor(Math.random() * SUMMARIES.length);
			if (next === prev) next = (next + 1) % SUMMARIES.length;
			return next;
		});

	const summarize = () => {
		if (prefersReducedMotion()) {
			pickNext();
			return setPhase('done');
		}
		setPhase('loading');
		setTimeout(() => {
			pickNext();
			setPhase('done');
		}, 650);
	};

	useEffect(() => {
		const reduce = prefersReducedMotion();
		const reveal = () => {
			setIndex(Math.floor(Math.random() * SUMMARIES.length));
			setPhase('done');
		};
		const timers = [
			setTimeout(() => {
				if (reduce) return reveal();
				setPhase('loading');
				timers.push(setTimeout(reveal, 650));
			}, 800),
		];
		return () => timers.forEach(clearTimeout);
	}, []);

	return (
		<div className='frost mx-auto my-4 w-full max-w-160 px-8 py-9 max-phone:px-5 max-phone:py-7'>
			<p
				{...part('start')}
				className='font-primary text-[2.6rem] font-bold leading-none max-small:text-[2.2rem]'
			>
				Jottr
			</p>
			<p className='mt-2 font-secondary text-[1.35rem] font-semibold max-small:text-[1.2rem]'>
				Your notes, <span className='text-link'>AI-powered.</span>
			</p>

			<p className='mt-4 font-secondary text-[1.1rem] leading-relaxed text-white/85'>
				Jottr is a cloud notebook for everything worth keeping: the thoughts, reminders, and loose
				ideas. Write as much as you like, and when a note runs long, one tap turns it into a clean
				summary written by AI. Handy, right? Sign up below.
			</p>

			<div className='mt-6'>
				<div {...part('example')} className='rounded-lg bg-white/5 p-4'>
					<span className='mb-1 block font-secondary text-[0.7rem] uppercase tracking-wider text-white/45'>
						your note
					</span>
					<p className='font-primary text-[1.1rem] leading-snug text-white/90'>
						Mom called about Diya&rsquo;s birthday this Saturday. She wants a small lunch at home,
						just close family, and gulab jamun instead of a cake. I still need to call Nani, order
						the sweets, pick up balloons, and find a gift she&rsquo;ll actually like.
					</p>
				</div>

				<div className='my-3 flex justify-center'>
					<button
						type='button'
						onClick={summarize}
						className='inline-flex cursor-pointer items-center gap-2 rounded-full border border-ai/40 bg-ai/10 px-4 py-1.5 font-secondary text-[0.95rem] text-ai transition-colors duration-200 hover:bg-ai/20'
					>
						<WandIcon className='aboutWand h-4 w-4' />
						{phase === 'done' ? 'Summarize again' : 'Summarize'}
					</button>
				</div>

				<div
					{...part('summary')}
					className='relative overflow-hidden rounded-lg border-l-2 border-ai bg-ai/10 p-4'
				>
					<span className='mb-2 flex items-center gap-1.5 font-secondary text-[0.7rem] uppercase tracking-wider text-ai'>
						<WandIcon className='h-3 w-3' />
						AI summary
					</span>
					{phase === 'loading' ? (
						<div aria-hidden='true'>
							<div className='shimmer-bar h-3 w-full'></div>
							<div className='shimmer-bar mt-2 h-3 w-4/5'></div>
						</div>
					) : phase === 'done' ? (
						<>
							<p className='aboutSummary font-secondary text-[1.05rem] leading-snug text-white'>
								{SUMMARIES[index]}
							</p>
							<span className='aboutSheen' aria-hidden='true'></span>
						</>
					) : (
						<p className='font-secondary text-[1rem] italic text-white/40'>
							Tap Summarize to condense the note above.
						</p>
					)}
				</div>
			</div>

			<p className='mt-6 font-secondary text-[0.95rem] text-soft'>
				Private by default. Synced instantly, ready on any device.
			</p>

			<div className='mt-6'>
				<Link
					{...part('signup')}
					to='/signup'
					className='inline-block rounded-md bg-linear-to-r from-brand-from to-brand-to px-5 py-2.5 font-secondary font-semibold text-white no-underline transition-opacity duration-300 hover:opacity-90'
				>
					Create a free account →
				</Link>
			</div>
		</div>
	);
};

export default About;
