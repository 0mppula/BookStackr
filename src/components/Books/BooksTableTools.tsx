import { format } from 'date-fns';
import { FC, useEffect, useRef, useState } from 'react';
import { CSVLink } from 'react-csv';
import { FaBook, FaCircleNotch, FaFileDownload, FaFilter, FaPlus } from 'react-icons/fa';
import { useSelector } from 'react-redux';
import { RootState } from '../../app/store';
import { bookStatusType } from '../../assets/data/books';
import {
	selectBookFilters,
	selectBooksTableSelectFilterOptions,
	selectQueryFilteredBooks,
} from '../../features/books/selectors';
import { defaultBookFilters } from '../../helpers/bookFilterParams';
import { updateBookFiltersType } from '../../hooks/useBookFilterParams';
import { selectItemType } from '../FormComponents/FormTypes';
import SelectInput from '../FormComponents/SelectInput';
import AddBookModal from '../Modals/AddBookModal';
import CustomCheckbox from './CustomCheckbox';

interface BooksTableToolsProps {
	updateFilters: updateBookFiltersType;
}

const BooksTableTools: FC<BooksTableToolsProps> = ({ updateFilters }) => {
	const [canGenerateCSV, setCanGenerateCSV] = useState(true);
	const [addModalOpen, setAddModalOpen] = useState<boolean>(false);

	const books = useSelector((state: RootState) => selectQueryFilteredBooks(state));
	const { query, statusFilters, yearReadFilters, categoryFilters, sortBy } = useSelector(
		(state: RootState) => selectBookFilters(state)
	);
	const { yearReadFilterOptions, categoryFilterOptions } = useSelector((state: RootState) =>
		selectBooksTableSelectFilterOptions(state)
	);

	// The search as typed, which is applied after a short delay.
	const [internalQuery, setInternalQuery] = useState(query);
	const appliedQuery = useRef(query);

	const defaultYearReadFilterIsSelected = yearReadFilters.some((filter) => filter.value === null);
	const defaultCategoryFilterIsSelected = categoryFilters.some((filter) => filter.value === null);

	const bookFiltersSelected = [
		!defaultYearReadFilterIsSelected,
		!defaultCategoryFilterIsSelected,
		statusFilters.length < 3,
		internalQuery.trim() !== '',
	].some((condition) => condition);

	useEffect(() => {
		// Show a search that came from the URL, but never overwrite what the user is typing.
		if (query !== appliedQuery.current) {
			appliedQuery.current = query;
			setInternalQuery(query);
		}
	}, [query]);

	useEffect(() => {
		const newQuery = internalQuery.trim();
		if (newQuery === query) return;

		let bounce = setTimeout(() => {
			appliedQuery.current = newQuery;
			updateFilters({ query: newQuery });
		}, 250);

		return () => clearTimeout(bounce);
		// updateFilters changes with the URL, so the delayed update never restores outdated filters.
	}, [internalQuery, query, updateFilters]);

	const handleDebounce = (e: React.ChangeEvent<HTMLInputElement>) => {
		setInternalQuery(e.target.value);
	};

	const handleStatusFilter = (e: React.ChangeEvent<HTMLInputElement>) => {
		let filterName = e.target.name as bookStatusType;
		let toggled = statusFilters.includes(filterName);
		let newFilters = toggled
			? [...statusFilters].filter((f) => f !== filterName)
			: [...statusFilters, filterName];

		updateFilters({ statusFilters: newFilters });
	};

	const handleSelectMultiChange = (e: selectItemType[], field: string) => {
		if (e.length === 0 && field === 'yearReadFilter') {
			updateFilters({ yearReadFilters: defaultBookFilters.yearReadFilters });
			return;
		}

		if (e.length === 0 && field === 'categoryFilter') {
			updateFilters({ categoryFilters: defaultBookFilters.categoryFilters });
			return;
		}

		// Remove the default option when a filter is selected.
		if (e.some((option) => option.value !== null)) {
			e = e.filter((option) => option.value !== null);
		}

		if (field === 'categoryFilter') {
			updateFilters({ categoryFilters: e });
		}

		if (field === 'yearReadFilter') {
			updateFilters({ yearReadFilters: e });
		}
	};

	const generateCSVData = () => {
		const headers = ['#', 'Autor', 'Title', 'Category', 'Medium', 'Year', 'Status'];

		const rows = books.map((book, index) => {
			return [
				index + 1,
				book.author,
				book.title,
				book.category
					.map((category) =>
						category
							.split(' ')
							.map((word) => word[0].toUpperCase() + word.slice(1))
							.join(' ')
					)
					.join(', '),
				book.readingMedium,
				book.yearRead,
				book.status,
			];
		});

		return [headers, ...rows];
	};

	const toggleCSVRateLimit = () => {
		setCanGenerateCSV(false);

		setTimeout(() => {
			setCanGenerateCSV(true);
		}, 1000);
	};

	return (
		<>
			<AddBookModal modalOpen={addModalOpen} setModalOpen={setAddModalOpen} />

			<div
				className="book-count"
				title={`${books.length} ${books.length === 1 ? 'book' : 'books'}`}
			>
				{books.length} <FaBook style={{ fontSize: '90%' }} />
			</div>

			<div className="table-tools">
				<div className="filters-buttons-container">
					<div className="filters">
						<CustomCheckbox
							label="Read"
							name="read"
							onChange={(e) => handleStatusFilter(e)}
							checked={statusFilters.some((filter) => filter === 'read')}
						/>

						<CustomCheckbox
							label="Reading"
							name="reading"
							onChange={(e) => handleStatusFilter(e)}
							checked={statusFilters.some((filter) => filter === 'reading')}
						/>

						<CustomCheckbox
							label="Want to read"
							name="want to read"
							onChange={(e) => handleStatusFilter(e)}
							checked={statusFilters.some((filter) => filter === 'want to read')}
						/>
					</div>

					<div className="buttons">
						<button
							aria-label="Clear all filters"
							title={
								!bookFiltersSelected ? 'No filters selected' : 'Clear all filters'
							}
							disabled={!bookFiltersSelected}
							className="btn-icon"
							onClick={() => {
								// Sorting hides no books, so it is not a filter to clear.
								updateFilters({ ...defaultBookFilters, sortBy });
								setInternalQuery('');
							}}
						>
							<FaFilter />
							Clear
						</button>

						<CSVLink
							aria-label="Download books data as CSV"
							title="Download books data as CSV"
							tabIndex={canGenerateCSV ? 0 : -1}
							aria-disabled={!canGenerateCSV}
							onClick={toggleCSVRateLimit}
							data={generateCSVData()}
							filename={`books-${format(Date.now(), 'dd-MM-yyyy')}.csv`}
							className={`btn btn-icon ${!canGenerateCSV ? 'disabled' : ''}`}
							target="_blank"
						>
							{canGenerateCSV ? (
								<FaFileDownload />
							) : (
								<span className="spin">
									<FaCircleNotch />
								</span>
							)}{' '}
							.csv
						</CSVLink>

						<button
							aria-label="Add a new book"
							title="Add a new book"
							className="btn-icon"
							onClick={() => setAddModalOpen(true)}
						>
							<FaPlus /> Add
						</button>
					</div>
				</div>

				<div className="query-select-container">
					<div className="query">
						<input
							type="search"
							placeholder="Search by title or author..."
							value={internalQuery}
							onChange={(e) => handleDebounce(e)}
						/>
					</div>

					<div className="select-container">
						<div
							className={
								defaultYearReadFilterIsSelected
									? 'disabled-first-select-option'
									: ''
							}
						>
							<SelectInput
								value={yearReadFilters}
								name="yearReadFilter"
								handleChange={handleSelectMultiChange}
								options={yearReadFilterOptions}
								placeholder="Select books by year..."
								errorPlaceholder={false}
								isSearchable
								isMulti
							/>
						</div>

						<div
							className={
								defaultCategoryFilterIsSelected
									? 'disabled-first-select-option'
									: ''
							}
						>
							<SelectInput
								value={categoryFilters}
								name="categoryFilter"
								handleChange={handleSelectMultiChange}
								options={categoryFilterOptions}
								placeholder="Select books by category..."
								errorPlaceholder={false}
								isSearchable
								isMulti
							/>
						</div>
					</div>
				</div>
			</div>
		</>
	);
};

export default BooksTableTools;
