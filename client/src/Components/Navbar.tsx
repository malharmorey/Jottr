import { useState, useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useQueryClient } from '@tanstack/react-query';
import useAlertStore from '../stores/alertStore';
import useAuth from '../hooks/useAuth';
import { clearSummaries } from '../lib/summaryCache';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCaretDown } from '@fortawesome/free-solid-svg-icons';

const navLink =
	'block py-2 font-secondary text-[1.05rem] font-medium text-white no-underline nav:px-3';

const Navbar = () => {
	const [menuOpen, setMenuOpen] = useState(false);

	const [isDesktop, setIsDesktop] = useState(() => window.matchMedia('(min-width: 992px)').matches);
	const queryClient = useQueryClient();
	const showAlert = useAlertStore((state) => state.showAlert);
	const { logout, isLoggedIn, userName } = useAuth();

	const navigate = useNavigate();
	// useAuth does not tell React about a login or logout. Both change the page, and this
	// draws the top bar again for each page.
	useLocation();

	useEffect(() => {
		const mq = window.matchMedia('(min-width: 992px)');
		const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
	}, []);

	// Close the open mobile menu (and its logout dropdown) on any click outside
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

	// Logging out current user and clearing user's notes array
	const handleLogout = () => {
		logout();
		void navigate('/login');
		queryClient.removeQueries({ queryKey: ['notes'] });
		queryClient.removeQueries({ queryKey: ['summary'] });
		clearSummaries();
		showAlert('Logged out successfully', 'success');
		closeMenu();
	};

	return (
		<>
			<nav
				id='navbar'
				className="fixed top-0 z-99 w-screen py-1 text-white before:absolute before:inset-0 before:-z-1 before:border before:border-frost-border before:bg-frost before:backdrop-blur-[7px] before:backdrop-saturate-191 before:content-['']"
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

					{/* grid 0fr→1fr animates to the exact content height, so the mobile
					    menu opens and closes at the same smooth speed */}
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
									<DropdownMenu.Root modal={false}>
										<DropdownMenu.Trigger asChild>
											<button
												type='button'
												className='flex cursor-pointer items-center border-none bg-transparent px-0 py-2 font-secondary text-[1.05rem] font-medium text-white outline-none nav:px-3'
											>
												{userName ? userName : 'User'}
												<FontAwesomeIcon icon={faCaretDown} widthAuto className='ml-2' />
											</button>
										</DropdownMenu.Trigger>
										<DropdownMenu.Portal>
											<DropdownMenu.Content
												align={isDesktop ? 'end' : 'start'}
												sideOffset={6}
												className='navDropdown z-100 min-w-fit rounded-md border border-frost-border bg-frost backdrop-blur-[7px] backdrop-saturate-191'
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
