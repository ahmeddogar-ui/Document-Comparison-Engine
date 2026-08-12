import { Fragment, createContext, forwardRef, useContext, useEffect, useMemo, useRef } from 'react';
import { useTheme, styled } from '@mui/material/styles';
import { VariableSizeList } from 'react-window';
import Autocomplete, { autocompleteClasses } from '@mui/material/Autocomplete';
import useMediaQuery from '@mui/material/useMediaQuery';
import TextField from '@mui/material/TextField';
import Checkbox from '@mui/material/Checkbox';
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import Chip from '@mui/material/Chip';
import Popper from '@mui/material/Popper';
import Typography from '@mui/material/Typography';
import CircularProgress from '@mui/material/CircularProgress';

const icon = <CheckBoxOutlineBlankIcon fontSize="small" />;
const checkedIcon = <CheckBoxIcon fontSize="small" />;

/* --------------------------------------------------------------- */
/*  Special entry for “Select All” – kept outside normal options   */
/* --------------------------------------------------------------- */
const SELECT_ALL = Symbol('SELECT_ALL');

function renderRow(props) {
    const { data, index, style } = props;

    const row = data[index];
    const option = row.option;
    const meta = row.meta || {};

    const selected = meta.selected;
    const filterOn = meta.filterOn;
    const isMultiple = meta.isMultiple;
    const isObject = meta.isObject;
    const selectedDeal = meta.selectedDeal;

    const counterPartyStatusColors = {
        'Proceed with Caution': '#B8860B',
        'Future Transaction Blocked': 'red',
        'On-Boarded and Available to Use': 'green',
    };

    const inlineStyle = {
        ...style,
        top: style.top,
        borderBottom: '1px solid #f0f0f0',
        padding: '0 5px',
        height: 'fit-content',
        fontSize: '12px',
        color:
            filterOn === 'Counter Party Status'
                ? counterPartyStatusColors[isObject ? option?.value : option] || 'black'
                : 'black',
    };

    /* ------------------- SELECT ALL ------------------- */
    if (option === SELECT_ALL) {
        return (
            <Typography component="li" {...row} style={inlineStyle}>
                <Checkbox
                    icon={<CheckBoxOutlineBlankIcon fontSize="small" />}
                    checkedIcon={<CheckBoxIcon fontSize="small" />}
                    checked={selected}
                    size="small"
                    sx={{ paddingTop: 0, paddingBottom: 0 }}
                />
                <strong>Select All</strong>
            </Typography>
        );
    }

    /* ------------------- NORMAL OPTION ------------------- */
    return (
        <Typography component="li" {...row} style={inlineStyle}>
            {isMultiple && (
                <Checkbox
                    icon={<CheckBoxOutlineBlankIcon fontSize="small" />}
                    checkedIcon={<CheckBoxIcon fontSize="small" />}
                    checked={selected}
                    size="small"
                    sx={{ paddingTop: 0, paddingBottom: 0 }}
                />
            )}

            {isObject
                ? `${selectedDeal || ''}${option?.value === 'SBLC'
                    ? 'Polymers - SBLC'
                    : option?.value}`
                : option === 'SBLC'
                    ? 'Polymers - SBLC'
                    : option}
        </Typography>
    );
}

/* --------------------------------------------------------------- */
/*  Virtualised list helpers (unchanged)                           */
/* --------------------------------------------------------------- */
const OuterElementContext = createContext({});

const OuterElementType = forwardRef((props, ref) => {
    const outerProps = useContext(OuterElementContext);
    return <div ref={ref} {...props} {...outerProps} />;
});

function useResetCache(data) {
    const ref = useRef(null);
    useEffect(() => {
        if (ref.current !== null) {
            ref.current.resetAfterIndex(0, true);
        }
    }, [data]);
    return ref;
}

const ListboxComponent = forwardRef(function ListboxComponent(props, ref) {
    const { children, ...other } = props;
    const itemData = [];

    children.forEach((item) => {
        itemData.push(item);
        itemData.push(...(item.children || []));
    });

    const theme = useTheme();
    const smUp = useMediaQuery(theme.breakpoints.up('sm'), { noSsr: true });
    const itemCount = itemData?.length;
    const itemSize = smUp ? 20 : 30;

    const getChildSize = () => itemSize;

    const getHeight = () => {
        if (itemCount > 8) return 8 * itemSize;
        return itemData.map(getChildSize).reduce((a, b) => a + b, 0);
    };

    const gridRef = useResetCache(itemCount);

    return (
        <div ref={ref}>
            <OuterElementContext.Provider value={other}>
                <VariableSizeList
                    ref={gridRef}
                    itemData={itemData}
                    height={getHeight() + 2}
                    width="100%"
                    outerElementType={OuterElementType}
                    innerElementType="ul"
                    itemSize={() => getChildSize()}
                    overscanCount={5}
                    itemCount={itemCount}
                >
                    {renderRow}
                </VariableSizeList>
            </OuterElementContext.Provider>
        </div>
    );
});

/* --------------------------------------------------------------- */
/*  Styled Popper                                                   */
/* --------------------------------------------------------------- */
const StyledPopper = styled(Popper)(
    {
        [`& .${autocompleteClasses.listbox}`]: {
            boxSizing: 'border-box',
            '& ul': { padding: 0, margin: 0 },
        },
    },
    ({ maxLength }) => ({
        minWidth: maxLength,
    })
);

/* --------------------------------------------------------------- */
/*  Main component – only “Select All” added                       */
/* --------------------------------------------------------------- */
export default function VirtualizedAutocomplete({
    isLoading = false,
    isMultiple = false,
    isObject = false,
    isRequired = false,
    isDisabled = false,
    isPlaceHolder = false,
    isWritable = false,
    filterOn = '',
    options = [],
    originalSelectedOptions = null,
    selectedOptions = null,
    selectedDeal = null,
    handleSelectChange = () => { },
}) {
    /* ---- popper width (unchanged) ---- */
    const getMaxLength = useMemo(
        () =>
            options.reduce(
                (max, current) =>
                    Math.max(max, (isObject ? current?.value?.length : current?.length || 0)),
                0
            ) *
            1.5 *
            5 +
            80,
        [options, isObject]
    );
    const PopperComponent = useMemo(
        () => (props) => <StyledPopper {...props} maxLength={getMaxLength} />,
        [getMaxLength]
    );

    /* ---- build virtual option list with Select-All when needed ---- */
    const { virtualOptions, selectAllSelected, allEnabledCount } = useMemo(() => {
        if (!isMultiple) {
            return { virtualOptions: options, selectAllSelected: false, allEnabledCount: 0 };
        }

        const disabledSet = new Set(
            filterOn === 'Nature of Business Relation'
                ? JSON.parse(originalSelectedOptions || '[]')
                : []
        );

        const enabled = [];
        const disabled = [];

        options.forEach((opt) => {
            const key = isObject ? opt.id : opt;
            (disabledSet.has(key) ? disabled : enabled).push(opt);
        });

        const allEnabledCount = enabled.length;

        const currentlySelected = Array.isArray(selectedOptions) ? selectedOptions : [];
        const selectAllSelected =
            allEnabledCount > 0 &&
            currentlySelected.length >= allEnabledCount &&
            enabled.every((opt) =>
                currentlySelected.some((sel) =>
                    isObject ? sel.id === opt.id : sel === opt
                )
            );

        const virtual = [SELECT_ALL, ...options];

        return { virtualOptions: virtual, selectAllSelected, allEnabledCount };
    }, [
        isMultiple,
        options,
        filterOn,
        originalSelectedOptions,
        selectedOptions,
        isObject,
    ]);

    const inputRef = useRef(null);

    const onChange = (event, newValue) => {
        // Detect if Select All was clicked
        const isSelectAllClicked = Array.isArray(newValue)
            ? newValue.some((opt) => opt === SELECT_ALL)
            : newValue === SELECT_ALL;

        if (isSelectAllClicked) {
            const disabledSet = new Set(
                filterOn === 'Nature of Business Relation'
                    ? JSON.parse(originalSelectedOptions || '[]')
                    : []
            );

            // Get all enabled options
            const enabledOpts = options.filter((opt) => {
                const key = isObject ? opt.id : opt;
                return !disabledSet.has(key);
            });

            const currentlySelected = Array.isArray(selectedOptions) ? selectedOptions : [];

            // Check if all enabled are already selected
            const allEnabledSelected =
                enabledOpts.length > 0 &&
                enabledOpts.every((opt) =>
                    currentlySelected.some((sel) =>
                        isObject ? sel.id === opt.id : sel === opt
                    )
                );

            // Toggle select all / clear all
            const next = allEnabledSelected ? [] : [...enabledOpts];
            handleSelectChange(filterOn, next);
            return;
        }

        // ---- Normal logic below ----
        const isInvalid = isRequired
            ? isMultiple
                ? newValue?.length === 0
                : !newValue
            : false;

        if (isInvalid) {
            inputRef?.current?.setCustomValidity('Please select at least one option.');
        } else {
            inputRef?.current?.setCustomValidity('');
        }
        inputRef?.current?.reportValidity();
        handleSelectChange(filterOn, newValue);
    };

    return (
        <Autocomplete
            size="small"
            sx={{ width: '100%' }}
            loading={isLoading}
            forcePopupIcon
            autoHighlight
            clearOnBlur
            disableClearable
            disableCloseOnSelect={isMultiple}
            multiple={isMultiple}
            limitTags={1}
            disabled={isDisabled}
            readOnly={!isWritable}
            options={virtualOptions}
            value={selectedOptions}
            isOptionEqualToValue={(option, value) =>
                option === SELECT_ALL
                    ? false
                    : isObject
                        ? option.id === value.id
                        : option === value
            }
            getOptionLabel={(option) => {
                if (option === SELECT_ALL) return 'Select All';
                if (isObject && option) {
                    const v = option.value?.toString() || '';
                    return v === 'SBLC' ? 'Polymers - SBLC' : v;
                }
                return option === 'SBLC' ? 'Polymers - SBLC' : option?.toString() || '';
            }}
            getOptionDisabled={(option) => {
                if (option === SELECT_ALL) return false;
                if (filterOn === 'Nature of Business Relation' && option) {
                    return JSON.parse(originalSelectedOptions || '[]').includes(
                        isObject ? option.id : option
                    );
                }
                return false;
            }}
            onChange={onChange}
            onInputChange={(event, newInputValue, reason) => {
                // Prevent clearing selected values during text deletion
                if (reason === "input" && newInputValue === "") {
                    return;
                }

                // Prevent accidental clearing when popup closes
                if (reason === "reset") {
                    return;
                }

            }}
            slots={{ popper: PopperComponent }}
            slotProps={{
                listbox: { component: ListboxComponent },
            }}
            renderTags={(values, getTagProps) => {
                const parsedOriginalSelectedOptions =
                    filterOn === 'Nature of Business Relation'
                        ? JSON.parse(originalSelectedOptions || '[]')
                        : [];
                const disabledValues = new Set(parsedOriginalSelectedOptions);

                return (
                    <>
                        {values.map((value, index) => {
                            const isChipDisabled =
                                isDisabled ||
                                disabledValues.has(isObject ? value.id : value);

                            const chipProps = {
                                ...getTagProps({ index }),
                                disabled: isChipDisabled,
                            };

                            if (index === 0) {
                                return (
                                    <Chip
                                        key={isObject ? value.id : value}
                                        size="small"
                                        label={isObject ? value?.value : value}
                                        sx={{ height: '22px', margin: '0 2px', width:"80px" }}
                                        {...chipProps}
                                    />
                                );
                            }
                            return null;
                        })}

                        {values?.length > 1 && (
                            <small className="MuiAutocomplete-tag MuiAutocomplete-tagSizeSmall">
                                +{values.length - 1}
                            </small>
                        )}
                    </>
                );
            }}
            renderInput={(params) => {
                const counterPartyStatusColors = {
                    'Proceed with Caution': '#B8860B',
                    'Future Transaction Blocked': 'red',
                    'On-Boarded and Available to Use': 'green',
                };

                return (
                    <TextField
                        {...params}
                        inputRef={inputRef}
                        size="small"
                        margin="dense"
                        label={isPlaceHolder ? '' : filterOn}
                        placeholder={isPlaceHolder ? filterOn : ''}
                        required={
                            isRequired
                                ? isMultiple
                                    ? selectedOptions?.length === 0
                                    : !selectedOptions
                                : false
                        }
                        sx={{
                            '& .MuiInputBase-input': {
                                overflow: 'hidden',
                                fontSize: '12px !important',
                                color: 'black',
                            },
                        }}
                        slotProps={{
                            input: {
                                ...params.InputProps,
                                endAdornment: (
                                    <Fragment>
                                        {isLoading ? (
                                            <CircularProgress
                                                color="inherit"
                                                size={20}
                                                sx={{ position: "absolute", right: "13px", top: "7px" }}
                                            />
                                        ) : null}
                                        {params.InputProps.endAdornment}
                                    </Fragment>
                                ),
                            },
                        }}
                        onKeyDown={(event) => {
                            if (filterOn === 'Nature of Business Relation') {
                                const parsedOriginalSelectedOptions = JSON.parse(
                                    originalSelectedOptions || '[]'
                                );
                                const disabledValues = new Set(parsedOriginalSelectedOptions);
                                const lastOption =
                                    selectedOptions?.[selectedOptions?.length - 1];
                                const isLastOptionDisabled = disabledValues.has(
                                    isObject ? lastOption?.id : lastOption
                                );

                                if (isLastOptionDisabled && event.key === 'Backspace') {
                                    event.stopPropagation();
                                }
                            }
                        }}
                    />
                );
            }}
            renderOption={(props, option, state) => {
                return {
                    ...props,
                    option,
                    meta: {
                        selected: option === SELECT_ALL ? selectAllSelected : state.selected,
                        index: state.index,
                        filterOn,
                        isMultiple,
                        isObject,
                        selectedDeal,
                    }
                };
            }}

        />
    );
}