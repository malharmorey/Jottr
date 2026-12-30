import { useState, useEffect, useSyncExternalStore } from 'react';
import { NavLink } from 'react-router';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import useAuth from '../hooks/useAuth';
import useLogout from '../hooks/useLogout';
import { track } from '../lib/statistics';
import { faCaretDown } from '@fortawesome/free-solid-svg-icons';
import Icon from './Icon';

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
									<DropdownMenu.Root
										modal={false}
										onOpenChange={(open) => open && track('user menu opened')}
									>
										<DropdownMenu.Trigger asChild>
											<button
												type='button'
												className='ph-no-autocapture flex cursor-pointer items-center border-none bg-transparent px-0 py-2 font-secondary text-[1.05rem] font-medium text-white outline-none nav:px-3'
											>
												{userName ? userName : 'User'}
												<Icon icon={faCaretDown} className='ml-2' />
											</button>
										</DropdownMenu.Trigger>
										<DropdownMenu.Portal>
											<DropdownMenu.Content
												align={isDesktop ? 'end' : 'start'}
												sideOffset={6}
												className='navDropdown z-100 min-w-fit rounded-md border border-frost-border bg-frost shadow-edge backdrop-blur-[7px] backdrop-saturate-191'
											>
												<DropdownMenu.Item
													className='cursor-pointer px-4 py-2 text-[1.05rem] text-white outline-none'
													onSelect={handleLogout}
												>
													Logout
												</DropdownMenu.Item>
											</DropdownMenu.Content>
										</DropdownMenu.Portal>
									</DropdownMenu.Root>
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
