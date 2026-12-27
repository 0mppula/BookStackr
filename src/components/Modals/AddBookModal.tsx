import { FC, useLayoutEffect, useRef, useState } from 'react';
import { RiCloseLine } from 'react-icons/ri';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../app/store';

import { bookCategories, bookMediums, bookStatuses } from '../../assets/data/bookSelectValues';
import { addBook } from '../../features/books/slice';
import { selectMaxBookIndex } from '../../features/books/selectors';
import useBookSuggestions from '../../hooks/useBookSuggestions';
import useCloseOnOverlayClickOrEsc from '../../hooks/useCloseOnOverlayClickOrEsc';
import useFocusTrap from '../../hooks/useFocusTrap';
import { getInitialBookFormState } from '../FormComponents/FormData';
import FormGroup from '../FormComponents/FormGroup';
import { addBookReqBodyType, bookFormDataType, selectItemType } from '../FormComponents/FormTypes';
import SelectInput from '../FormComponents/SelectInput';
import TextInput from '../FormComponents/TextInput';

const sortedBookCategories = [...bookCategories].sort((a, b) => (a.label > b.label ? 1 : -1));

interface AddBookModalProps {
	modalOpen: boolean;
	setModalOpen: Function;
}

const AddBookModal: FC<AddBookModalProps> = ({ modalOpen, setModalOpen }) => {
	const [formData, setFormData] = useState<bookFormDataType>(() =>
		getInitialBookFormState(new Date().getFullYear())
	);
	// Once the user edits one of these fields by hand, the suggestions no longer touch it.
	const [authorEdited, setAuthorEdited] = useState(false);
	const [categoryEdited, setCategoryEdited] = useState(false);
	const maxBookIndex = useSelector((state: RootState) => selectMaxBookIndex(state));

	const outerModalRef = useRef<HTMLDivElement>(null);
	const innerModalRef = useRef<HTMLFormElement>(null);

	const dispatch = useDispatch<any>();

	useCloseOnOverlayClickOrEsc(modalOpen, setModalOpen, 'modal-overlay');
	useFocusTrap(innerModalRef, modalOpen);

	const { author, title, category, readingMedium, yearRead, status } = formData;

	// Search by author only if the user typed it, a suggested one would just repeat the lookup.
	const suggestions = useBookSuggestions(
		title.value,
		authorEdited ? author.value : '',
		!authorEdited || !categoryEdited
	);

	// A layout effect, as a passive one can run after the user's first keystroke and erase it.
	useLayoutEffect(() => {
		const { author, categories } = suggestions;

		setFormData((prevState) => ({
			...prevState,
			...(!authorEdited && {
				author: {
					...prevState.author,
					value: author,
					error: author ? '' : prevState.author.error,
				},
			}),
			...(!categoryEdited && {
				category: {
					...prevState.category,
					value: categories.length ? [...categories] : null,
					error: categories.length ? '' : prevState.category.error,
				},
			}),
		}));
	}, [suggestions, authorEdited, categoryEdited]);

	const getCategoryHint = () => {
		if (categoryEdited) return;
		if (suggestions.status === 'loading') return 'Looking up categories on Goodreads...';
		if (suggestions.status === 'error') return 'Goodreads lookup failed, select manually.';
		if (suggestions.status === 'done') {
			return suggestions.categories.length
				? 'Suggested from Goodreads'
				: 'No matching categories on Goodreads, select manually.';
		}
	};

	const handleSubmit = () => {
		let error = validateForm();

		if (!error) {
			let bookData: addBookReqBodyType = {
				index: maxBookIndex + 1,
				author: author.value,
				title: title.value,
				yearRead: +yearRead.value,
				category: Array.isArray(category.value)
					? [...category.value]?.map((val) => val.value)
					: [],
				readingMedium: readingMedium?.value?.value,
				lastReadAt: status?.value?.value === 'read' ? new Date().toISOString() : null,
				updatedAt: new Date().toISOString(),
				status: status?.value?.value,
			};

			dispatch(addBook(bookData));
			setModalOpen(false);
			setFormData(() => getInitialBookFormState(new Date().getFullYear()));
			setAuthorEdited(false);
			setCategoryEdited(false);
		}
	};

	const handleClose = () => {
		setModalOpen(false);
	};

	const validateForm = (): boolean => {
		let error: boolean = false;
		const allFormFields = { ...formData };

		// Loop over the form data fields.
		Object.keys(formData).forEach((key) => {
			const fieldObj = formData[key as keyof bookFormDataType];
			if (fieldObj.required) {
				// Check if required field is not empty.
				if (
					!fieldObj.value ||
					(Array.isArray(fieldObj.value) && fieldObj.value.length === 0)
				) {
					allFormFields[key as keyof bookFormDataType].error = 'This field is required!';
					error = true;
				} else {
					allFormFields[key as keyof bookFormDataType].error = '';
				}
			}
		});
		setFormData({ ...allFormFields });
		return error;
	};

	const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const field = e.target.name;
		const value = e.target.value;
		const fieldObj = formData[field as keyof bookFormDataType];

		if (field === 'author') setAuthorEdited(true);

		setFormData((prevState) => ({ ...prevState, [field]: { ...fieldObj, value } }));
	};

	const handleSelectMultiChange = (e: selectItemType[], field: string) => {
		if (field === 'category') setCategoryEdited(true);

		const fieldObj = formData[field as keyof bookFormDataType];

		// Set the value of the selection to lowercase.
		const lowerCasedValues = [...e].map((e) => ({ ...e, value: e.value?.toLowerCase() }));

		setFormData((prevState) => ({
			...prevState,
			[field]: { ...fieldObj, value: lowerCasedValues },
		}));
	};

	const handleSelectChange = (e: selectItemType, field: string) => {
		const fieldObj = formData[field as keyof bookFormDataType];

		// Set the value of the selection to lowercase.
		setFormData((prevState) => ({
			...prevState,
			[field]: { ...fieldObj, value: { ...e, value: e.value?.toLowerCase() } },
		}));
	};

	return (
		<div
			className={`modal-overlay ${modalOpen ? 'show' : ''}`}
			aria-modal={modalOpen ? true : false}
			ref={outerModalRef}
		>
			<form className="modal" ref={innerModalRef} onSubmit={(e) => e.preventDefault()}>
				<button
					className="close-container"
					type="button"
					onClick={handleClose}
					tabIndex={modalOpen ? 0 : -1}
				>
					<RiCloseLine />
				</button>

				<div className="modal-header">
					<h2>Add New Book</h2>
				</div>

				<div className="modal-mody">
					<FormGroup>
						<TextInput
							label="Title"
							name="title"
							placeholder="Enter books title name..."
							value={title.value}
							error={title.error}
							required={title.required}
							handleChange={handleChange}
							tabIndex={modalOpen ? 0 : -1}
						/>

						<TextInput
							label="Author"
							name="author"
							placeholder="Enter author name..."
							value={author.value}
							error={author.error}
							required={author.required}
							handleChange={handleChange}
							tabIndex={modalOpen ? 0 : -1}
						/>
					</FormGroup>

					<FormGroup>
						<SelectInput
							label="Category"
							value={category?.value}
							name="category"
							handleChange={handleSelectMultiChange}
							options={sortedBookCategories}
							placeholder="Select book category..."
							isMulti
							isSearchable
							required={category.required}
							error={category.error}
							isLoading={!categoryEdited && suggestions.status === 'loading'}
							hint={getCategoryHint()}
						/>
					</FormGroup>

					<FormGroup>
						<SelectInput
							label="Reading Medium"
							value={readingMedium?.value}
							name="readingMedium"
							handleChange={handleSelectChange}
							options={bookMediums}
							placeholder="Select reading medium..."
							required={readingMedium.required}
							error={readingMedium.error}
						/>

						<SelectInput
							label="Status"
							value={status?.value}
							name="status"
							handleChange={handleSelectChange}
							options={bookStatuses}
							placeholder="Select book status..."
							required={status.required}
							error={status.error}
						/>
					</FormGroup>

					<FormGroup>
						<TextInput
							label="Year Read / Reading"
							name="yearRead"
							placeholder="Enter year read..."
							value={yearRead.value}
							error={yearRead.error}
							required={yearRead.required}
							handleChange={handleChange}
							tabIndex={modalOpen ? 0 : -1}
							numberInput
						/>
					</FormGroup>
				</div>

				<div className="modal-footer">
					<button
						tabIndex={modalOpen ? 0 : -1}
						className="btn btn-block"
						onClick={handleSubmit}
					>
						Add
					</button>
				</div>
			</form>
		</div>
	);
};

export default AddBookModal;
