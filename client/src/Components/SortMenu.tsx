import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { faArrowDownWideShort, faCheck } from '@fortawesome/free-solid-svg-icons';
import useListViewStore, { GROUPS, isGroup, isSort, SORTS } from '../stores/listViewStore';
import Icon from './Icon';

type ChoicesProps = {
	title: string;
	options: Record<string, string>;
	value: string;
	onChange: (value: string) => void;
};

const Choices = ({ title, options, value, onChange }: ChoicesProps) => (
	<DropdownMenu.RadioGroup value={value} onValueChange={onChange}>
		<DropdownMenu.Label className='px-3 pb-1 pt-2 text-[0.8rem] text-white/60'>
			{title}
		</DropdownMenu.Label>
		{Object.entries(options).map(([key, label]) => (
			<DropdownMenu.RadioItem
				key={key}
				value={key}
				// keeps the menu open, so the user can choose both
				onSelect={(event) => event.preventDefault()}
				className='flex cursor-pointer items-center justify-between gap-6 rounded px-3 py-1.5 text-white outline-none data-highlighted:bg-white/10'
			>
				{label}
				<DropdownMenu.ItemIndicator>
					<Icon icon={faCheck} />
				</DropdownMenu.ItemIndicator>
			</DropdownMenu.RadioItem>
		))}
	</DropdownMenu.RadioGroup>
);

const SortMenu = () => {
	const { sort, group, change } = useListViewStore();
	return (
		<DropdownMenu.Root modal={false}>
			<DropdownMenu.Trigger
				aria-label='Sort notes'
				className='flex shrink-0 cursor-pointer items-center gap-2 rounded-full border border-frost-border bg-frost p-2.5 font-secondary text-[1.05rem] text-white shadow-edge backdrop-blur-[7px] backdrop-saturate-191 md:px-4'
			>
				<Icon icon={faArrowDownWideShort} className='mx-0.5 my-[0.1rem] text-[1.05rem]' />
				<span className='hidden leading-none md:inline'>Sort</span>
			</DropdownMenu.Trigger>
			<DropdownMenu.Portal>
				<DropdownMenu.Content
					align='end'
					sideOffset={6}
					className='navDropdown z-100 min-w-48 rounded-lg border border-frost-border bg-frost p-1.5 font-secondary shadow-edge backdrop-blur-[7px] backdrop-saturate-191'
				>
					<Choices
						title='Sort by'
						options={SORTS}
						value={sort}
						onChange={(value) => isSort(value) && change({ sort: value })}
					/>
					<Choices
						title='Group by'
						options={GROUPS}
						value={group}
						onChange={(value) => isGroup(value) && change({ group: value })}
					/>
				</DropdownMenu.Content>
			</DropdownMenu.Portal>
		</DropdownMenu.Root>
	);
};

export default SortMenu;
