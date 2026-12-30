import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { faCaretDown } from '@fortawesome/free-solid-svg-icons';
import { track } from '../lib/statistics';
import Icon from './Icon';

export type UserMenuProps = { name: string; isDesktop: boolean; onLogout: () => void };

const UserMenu = ({ name, isDesktop, onLogout }: UserMenuProps) => (
	<DropdownMenu.Root modal={false} onOpenChange={(open) => open && track('user menu opened')}>
		<DropdownMenu.Trigger asChild>
			<button
				type='button'
				className='ph-no-autocapture flex cursor-pointer items-center border-none bg-transparent px-0 py-2 font-secondary text-[1.05rem] font-medium text-white outline-none nav:px-3'
			>
				{name}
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
					onSelect={onLogout}
				>
					Logout
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Portal>
	</DropdownMenu.Root>
);

export default UserMenu;
