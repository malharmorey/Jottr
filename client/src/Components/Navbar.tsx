import {
	type ComponentType,
	lazy,
	Suspense,
	useState,
	useEffect,
	useSyncExternalStore,
} from 'react';
import { NavLink } from 'react-router';
import useAuth from '../hooks/useAuth';
import useLogout from '../hooks/useLogout';
import { loadUserMenu } from '../lib/loadPage';
import LogoutButton from './LogoutButton';
import type { UserMenuProps } from './UserMenu';
import { faCaretDown } from '@fortawesome/free-solid-svg-icons';
import Icon from './Icon';

// Only a logged-in user needs it, so visitors do not load it
const UserMenu = lazy<ComponentType<UserMenuProps>>(() =>
	loadUserMenu().catch(() => ({ default: LogoutButton }))
);

const navLink =
	'block py-2 font-secondary text-[1.05rem] font-medium text-white no-underline nav:px-3';

const DESKTOP = '(min-width: 992px)';
const readDesktop = () => window.matchMedia(DESKTOP).matches;
const watchDesktop = (onChange: () => void) => {
	const query = window.matchMedia(DESKTOP);
	query.addEventListener('change', onChange);
	return () => query.removeEventListener('change', onChange);
};

const Navbar = () => {
	const [menuOpen, setMenuOpen] = useState(false);

	const isDesktop = useSyncExternalStore(watchDesktop, readDesktop, () => false);
	const { isLoggedIn, userName } = useAuth();
	const { mutate: logOut } = useLogout();

	useEffect(() => {
		if (!menuOpen) return;
		const onPointerDown = (e: PointerEvent) => {
			const nav = document.getElementById('navbar');
			const inside = e.target instanceof Node && nav?.contains(e.target);
			if (nav && !inside) setMenuOpen(false);
		};
		document.addEventListener('pointerdown', onPointerDown);
		return () => document.removeEventListener('pointerdown', onPointerDown);
	}, [menuOpen]);

	const closeMenu = () => setMenuOpen(false);

	const handleLogout = () => {
		logOut();
		closeMenu();
	};

	return (
		<>
			<nav
				id='navbar'
				className="fixed top-0 z-99 w-screen py-1 text-white before:absolute before:inset-0 before:-z-1 before:border before:border-frost-border before:bg-frost before:shadow-edge-bar before:backdrop-blur-[7px] before:backdrop-saturate-191 before:content-['']"
			>
				<div className='flex flex-wrap items-center justify-between px-3 nav:px-4'>
					<NavLink
						className='flex items-center pt-1.75 font-primary text-[1.5rem] font-bold text-white no-underline'
						to='/'
						onClick={closeMenu}
					>
						Jottr
					</NavLink>

					<button
						type='button'
						className='cursor-pointer border-none bg-transparent p-1 focus:outline-none nav:hidden'
						onClick={() => setMenuOpen((open) => !open)}
						aria-expanded={menuOpen}
						aria-label='Toggle navigation'
					>
						<span className='hamburgerIcon' data-open={menuOpen}></span>
					</button>

					<div
						className={`grid basis-full transition-[grid-template-rows,opacity] duration-300 ease-pro nav:block! nav:opacity-100! nav:basis-auto nav:grow ${
							menuOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
						}`}
					>
						<div className='flex min-h-0 flex-col overflow-hidden nav:flex-row nav:items-center nav:overflow-visible'>
							<ul className='ml-2 flex list-none flex-col nav:mr-auto nav:flex-row'>
								<li>
									<NavLink to='/' className={navLink} onClick={closeMenu}>
										Home
									</NavLink>
								</li>
								<li>
									<NavLink to='/about' className={navLink} onClick={closeMenu}>
										About
									</NavLink>
								</li>
							</ul>

							{isLoggedIn && (
								<div className='ml-2'>
									<Suspense
										fallback={
											<span className='flex items-center py-2 font-secondary text-[1.05rem] font-medium nav:px-3'>
												{userName}
												<Icon icon={faCaretDown} className='ml-2' />
											</span>
										}
									>
										<UserMenu
											name={userName || 'User'}
											isDesktop={isDesktop}
											onLogout={handleLogout}
										/>
									</Suspense>
								</div>
							)}
						</div>
					</div>
				</div>
			</nav>
			<div className='underNavbar' style={{ height: '3.6rem' }}></div>
		</>
	);
};

export default Navbar;
