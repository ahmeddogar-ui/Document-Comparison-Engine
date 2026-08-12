import { forwardRef, memo, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { MaterialReactTable, useMaterialReactTable, MRT_ShowHideColumnsButton } from 'material-react-table';
import Button from '@mui/material/Button';
import { LoadingButton } from '@mui/lab';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import CircularProgress from '@mui/material/CircularProgress';
import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
import Slide from '@mui/material/Slide';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchOffIcon from '@mui/icons-material/SearchOff';
import LockResetIcon from '@mui/icons-material/LockReset';
import ClearIcon from '@mui/icons-material/Clear';
import TextField from '@mui/material/TextField';
import SearchIcon from '@mui/icons-material/Search';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import EditIcon from '@mui/icons-material/Edit';
import { RenderCustomCell } from './DataTableCustomCell';
import { useNavigate } from 'react-router-dom';
import Form from './Form';
import useUser from '../hooks/useUser';
import { roles } from '../constants/roles.constant';
import { Checkbox, Typography } from '@mui/material';
import StatusBadge from './StatusBadge';
import dayjs from 'dayjs';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers';
import utc from 'dayjs/plugin/utc'; // Make sure this plugin is imported and extended
import customParseFormat from 'dayjs/plugin/customParseFormat';

dayjs.extend(utc);
dayjs.extend(customParseFormat);   // helps with flexible parsing

const MaterialReactDataTable = forwardRef(({
  title = "",
  isWritable = false,
  isLoading = false,
  isTabChanged = false,
  showActions = false,
  showStatusToggle = false,
  actionType = "Add",
  triggerDataRefresh = false,
  tableData = {},
  columnWidths = {},
  dynamicPagination = false,
  pagination = { pageIndex: 0, pageSize: 100 },
  rowCount = 0,
  isReportExportable = false,
  modalMaxWidth,
  isExportingRows = false,
  isEditable = false,
  isEditableRecordLoading = false,
  recordToEdit = null,
  allowFileUpload = false,
  docTitles = [],
  docTypes = [],
  newFiles = [],
  uploadedFiles = [],
  dateFields = [],
  multilineFields = [],
  dropdowns = {},
  notObjectDropdowns = [],
  multiSelectFields = [],
  requiredFields = [],
  fieldsToDropOnForm = [],
  formColumns = [],
  doesContainDropdowns = false,
  setDropdowns = () => { },
  handleExportRows = () => { },
  setPagination = () => { },
  setGlobalFilterValue = () => { },
  setTriggerDataRefresh = () => { },
  setIsDataChanged = () => { },
  handleGlobalFilter = () => { },
  handleResetPassword = () => { },
  handleRecordStatusChange = () => { },
  setDocTitles = () => { },
  setDocTypes = () => { },
  setNewFiles = () => { },
  setUploadedFiles = () => { },
  setRecordToEdit = () => { },
  handleUpdateRecord = () => { },
  handleAddRecord = () => { },
  handleGetRecord = () => { },
  logOut = () => { },
}, ref) => {

  // HOOKS 
  const navigate = useNavigate();

  /* DATA VARIABLES */
  const [columns, setColumns] = useState([]);
  const [data, setData] = useState([]);
  const [filteredData, setFilteredData] = useState([]);

  /* DATATABLE GLOBAL FILTER VARIABLES */
  const [showGlobalFilterTextField, setShowGlobalFilterTextField] = useState(false);
  const [globalFilterInputValue, setGlobalFilterInputValue] = useState("");
  const searchInputRef = useRef(null);
  const searchButtonRef = useRef(null);
  const resetButtonRef = useRef(null);

  /* AUTHENTICATION VARIABLES */
  const currentUser = useUser();
  const isDeveloperRole = currentUser?.role === roles[2];
  const isAdminRole = currentUser?.role === roles[7];

  /* FORM VARIABLES */
  const [showModal, setShowModal] = useState(false);
  const [selectedRow, setSelectedRow] = useState({});
  const [rowType, setRowType] = useState(null);
  const [deletedRowFileIds, setDeletedRowFileIds] = useState([]);

  /* DATATABLE CONFIG */
  const table = useMaterialReactTable({
    columns,
    data: filteredData,
    enableFacetedValues: true,
    enableColumnResizing: true,
    enableDensityToggle: false,
    enableFullScreenToggle: false,
    enableColumnVirtualization: true,
    paginateExpandedRows: false,
    enableStickyHeader: true,
    enableStickyFooter: true,
    filterFromLeafRows: true,
    enableClickToCopy: false,
    enableRowActions: showActions || isEditable,
    enableFilterMatchHighlighting: true,
    positionActionsColumn: 'first',
    positionToolbarAlertBanner: 'bottom',
    columnFilterDisplayMode: 'popover',
    autoResetAll: title === "Dashboard" ? isTabChanged : false,
    columnVirtualizerOptions: { overscan: columns.length - 1 },
    manualPagination: dynamicPagination,
    rowCount: dynamicPagination ? rowCount : filteredData?.length?.length,
    state: {
      columnOrder: [
        'mrt-row-actions', // ← Add this first
        ...(tableData?.columns || [])
      ],
      ...(dynamicPagination ? { pagination } : {}),
    },
    ...(dynamicPagination ? { onPaginationChange: setPagination } : {}),
    initialState: {
      density: 'compact',
      pagination: { pageIndex: 0, pageSize: 100 },
    },
    renderTopToolbarCustomActions: ({ table }) => (
      <>
        {title === "Requests" &&
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              gap: 1,
              bgcolor: "#F5FFFE", // light turquoise background
              color: "#0c4a6e",   // main text color
              px: 2,
              borderRadius: 1,
            }}
          >
            {/* MUI Info icon */}
            <InfoOutlinedIcon sx={{ color: "#3B73B9", fontSize: 20 }} />

            {/* Message text */}
            <Typography
              sx={{
                fontSize: "12px",   // 👈 fixed 12px
                fontWeight: 500,
                lineHeight: 1.4,
              }}
            >
              Columns marked with <span style={{ color: "#0284c7", fontWeight: 700 }}>*</span> indicate the current request status from the respective party:{" "}
              <strong>Developer</strong>, <strong>Service Provider</strong>, or <strong>Insurance Provider</strong>.
            </Typography>
          </Box>

        }
        <div>
          <Button
            ref={resetButtonRef}
            className="!hidden"
            onClick={() => handleResetTable(table)}
          />
          {isReportExportable && (
            <LoadingButton
              startIcon={<FileDownloadIcon sx={{ marginTop: '-1px', marginRight: '5px' }} />}
              size="small"
              variant="outlined"
              loading={isExportingRows}
              loadingIndicator={<CircularProgress size={16} sx={{ color: '#ffffff' }} />}
              disabled={table.getPrePaginationRowModel().rows.length === 0 || isExportingRows}
              onClick={() => handleExportRows(table.getPrePaginationRowModel().rows, tableData?.columns || [])}
            >
              Export {title}
            </LoadingButton>
          )}
        </div>
      </>
    ),
    renderToolbarInternalActions: ({ table }) => (
      <>


        <Slide
          direction="left"
          in={showGlobalFilterTextField}
          mountOnEnter
          unmountOnExit
        >
          <TextField
            inputRef={searchInputRef}
            placeholder="Search..."
            className="global-search mr-1"
            value={globalFilterInputValue || ""}
            disabled={data?.length === 0}
            onChange={handleGlobalFilterValueChange}
            onKeyDown={handleEnterPress}
            slotProps={{
              inputLabel: { shrink: false },
              input: {
                endAdornment: (
                  <>
                    <IconButton
                      title="Clear"
                      size="small"
                      onClick={handleClearGlobalFilter}
                    >
                      <ClearIcon fontSize="small" sx={{ color: '#5c636a !important' }} />
                    </IconButton>
                    <IconButton
                      ref={searchButtonRef}
                      title="Search"
                      size="small"
                      onClick={() => handleGlobalFilter(data)}
                    >
                      <SearchIcon fontSize="small" sx={{ color: '#5c636a' }} />
                    </IconButton>
                  </>
                ),
              },
            }}
          />
        </Slide>
        <IconButton
          title="Search"
          className="!ml-2"
          onClick={handleShowGlobalFilterTextField}
        >
          {showGlobalFilterTextField ? (
            <SearchOffIcon fontSize="small" sx={{ color: 'var(--customPrimary)' }} />
          ) : (
            <SearchIcon fontSize="small" sx={{ color: 'var(--customPrimary)' }} />
          )}
        </IconButton>
        <IconButton
          title="Refresh Data"
          onClick={() => {
            handleClearGlobalFilter();
            setTriggerDataRefresh(!triggerDataRefresh)
            table.resetColumnFilters()
          }}
        >
          <RefreshIcon fontSize="small" sx={{ color: 'var(--customPrimary)' }} />
        </IconButton>
        <MRT_ShowHideColumnsButton
          table={table}
          sx={{
            '> svg': {
              fill: '#ffffff'
            }
          }}
        />
      </>
    ),
    renderEmptyRowsFallback: () => (
      <p className="empty-table">
        {!isLoading && tableData?.rows?.length === 0 && "Upload a PDF file to extract and view tabular data"}
      </p>
    ),

    renderRowActions: ({ row }) => {
      const rowData = row.original || {};
      const companyType = rowData?.["Company Type"];
      const userRole = rowData?.["Role"];
      const isDeveloperCompany = companyType === "Developer";
      const canEditBasedOnRole =
        (title === "Company") ?
          (isDeveloperRole && !isDeveloperCompany) ||
          (isAdminRole && isDeveloperCompany)
          :
          (isDeveloperRole && userRole !== "Developer") ||
          (isAdminRole && userRole === "Developer");

      const isEditDisabled = !isWritable || (!canEditBasedOnRole && ["User Management", "Company"].includes(title));

      // ENABLE / DISABLE
      const isDeleted = rowData.is_deleted === 1;

      // treat missing Status safely
      const isActive = rowData?.Status
        ? rowData.Status === 'Active'
        : true; // default active if Status not present

      const shouldEnable = isDeleted || (title ==="User Management" && !isActive);

      const buttonColor = shouldEnable ? 'success' : 'error';
      const buttonLabel = shouldEnable ? 'Enable' : 'Disable';
      const nextRowStatus = shouldEnable ? 0 : 1;
console.log('rowData for actions:', isDeleted, rowData);

      return (
        <Box className="flex justify-center items-center !w-full h-full">
          {(isEditable || showActions) && (
            <>
              <Tooltip title="Edit">

                <IconButton
                  color="primary"
                  size="small"
                  disabled={isEditDisabled}
                  onClick={() => handleEditRow(rowData)}
                >
                  <EditIcon sx={{ color: '#065886', fontSize: '10px' }} />
                </IconButton>
              </Tooltip>
              {showStatusToggle &&
                <Tooltip title="Status">
                  <Button
                    className={`capitalize !text-[10px] !font-bold`}
                    color={buttonColor}
                    disabled={isEditDisabled}
                    onClick={() =>
                      handleRecordStatusChange({
                        ...rowData,
                        row_status: nextRowStatus,
                      })
                    }
                  >
                    {buttonLabel}
                  </Button>
                </Tooltip>
              }

            </>
          )}
        </Box>
      );
    },

    displayColumnDefOptions: {
      'mrt-row-actions': {
        size: 100,
        grow: false,
        visibleInShowHideMenu: false
      }
    },
    filterFns: {
      multiSelect: (row, columnId, filterValue) => {
        if (!filterValue || filterValue.length === 0) {
          return true;
        }
        return filterValue?.includes(row.getValue(columnId));
      }
    },
    muiTableProps: {
      sx: {
        caption: {
          captionSide: 'top'
        },
        '& .MuiTableCell-root': {
          backgroundColor: 'transparent'
        },
        '& .MuiTableCell-alignLeft:first-of-type': {
          justifyContent: 'center',
        },
        '& .MuiTableCell-footer': {
          borderColor: '#e7e7e7'
        },
      }
    },
    muiTableContainerProps: {
      sx: {
        // height: showGlobalFilterTextField
        //   ? 'calc(100vh - 156px)' : '100%',
        height: ["Requests", "Property", "Property Type"].includes(title) ? 'calc(100vh - 200px)' : 'calc(100vh - 150px)',
        overflow: 'auto'
      }
    },
    muiTableBodyProps: {
      sx: {
        '& .MuiTableCell-root': {
          borderColor: '#e7e7e7',
          paddingTop: 0,
          paddingBottom: 0,
          backgroundColor: 'transparent'
        }
      }
    },
    muiTableHeadProps: {
      sx: {
        zIndex: !isLoading ? 1 : 0,
        '& .MuiTableCell-head': {
          paddingTop: 0,
          justifyContent: 'center',
          backgroundColor: 'var(--customPrimary) !important',
          color: '#ffffff'
        },
        ...(showActions && {
          '& .MuiTableCell-head:nth-last-of-type(2) > div': {
            justifyContent: 'center !important',

          },
          '& .MuiTableCell-head:last-of-type': {
            boxShadow: 'none',
            border: 'none'
          },
          '& .Mui-TableHeadCell-Content': {
            justifyContent: 'center !important',

          },
        })
      }
    },
    muiTableHeadCellProps: {
      sx: {
        backgroundColor: 'transparent',
        color: '#ffffff',
        border: 'none',
        fontSize: '13px',
        fontWeight: '700',
        paddingTop: 0,
        paddingBottom: 0,
        '& .MuiSvgIcon-root': {
          color: '#ffffff !important'
        },
      }
    },
    muiTableBodyRowProps: () => ({
      sx: {
        height: '20px',
        fontSize: '12px',
        '&:nth-of-type(even)': {
          backgroundColor: '#f5f5f5 !important',
        },
        '&:hover': {
          backgroundColor: '#ddf3ff',
        },
      },
    }),
    muiTableBodyCellProps: ({ column }) => {
      let color = "black";
      let backgroundColor = "transparent";
      let fontWeight = "normal";
      let align = 'left';

      if (column.columnDef.type === 'number' ||
        column.columnDef.type === 'float' ||
        column.columnDef.type === 'int') {
        align = 'right';
      }

      if (column.id === 'photoLinks' || column.id.endsWith('photoLinks')) {
        align = 'center';
      }

      if (column.id === 'mrt-row-actions') {
        backgroundColor = "white";
      }

      return {
        align,
        sx: {
          border: '1px solid rgba(81, 81, 81, .5)',
          opacity: 1,
          overflow: 'visible',
          whiteSpace: 'wrap',
          color,
          backgroundColor,
          fontWeight,
        }
      };
    },
    muiTableFooterCellProps: {
      sx: {
        justifyContent: 'flex-end',
        border: '1px solid rgba(81, 81, 81, .5)',
      },
    },
    muiFilterAutocompleteProps: {
      sx: {
        '& .MuiAutocomplete-input': {
          width: '100% !important'
        }
      }
    },
    muiLinearProgressProps: {
      sx: {
        color: 'secondary',
        variant: 'indeterminate'
      }
    },
    muiPaginationProps: {
      showRowsPerPage: false,
      showFirstButton: true,
      showLastButton: true
    },
    muiTablePaperProps: {
      className: 'custom_table',
      sx: {
        height: '100%',
        width: '100%',
        '& > .MuiBox-root:last-child': {
          minHeight: '3em',
          zIndex: 0,
          display: 'block',
        },
        '& > .MuiBox-root:first-of-type': {
          zIndex: 0,
        },
        '& .MuiBox-root .Mui-ToolbarDropZone': {
          zIndex: 0
        },
        '& > .MuiBox-root:last-child .MuiTablePagination-root': {
          padding: '10px'
        },
        '& > .MuiBox-root:last-child .MuiTablePagination-root > span': {
          fontSize: '14px'
        },
      }
    },
    muiTableFooterProps: {
      sx: {
        display: 'table-footer-group',
      },
    },
  });

  useEffect(() => {
    let tableColumns = tableData?.columns || [];
    const { rows: tableRows = [], filtered_rows: filteredTableRows = [], data_types: tableColumnDataTypes = {} } = tableData;
    const tempColumns = [];

    const hiddenColumns = ["id", "is_deleted", "company_id", "claim_id", "occupant_id", "is_paid_by_developer", "request_raised_by", "thumbnailUrl", "fullImageUrl", "business_location_id", "business_location_name"];
    tableColumns = tableColumns.filter(column => !hiddenColumns.includes(column));

    const sampleRow = tableRows[0] || {};

    const detectType = (value, column) => {
      if (value === null || value === undefined || value === '') return 'string';

      // If column is explicitly listed as a date field, mark as date
      if (dateFields.includes(column)) return 'date';

      // Detect numeric fields
      if (!isNaN(parseFloat(value)) && isFinite(value)) return 'number';

      // Default type
      return 'string';
    };

    tableColumns.forEach((column) => {
      const declaredType = tableColumnDataTypes[column] || '';
      const sampleValue = sampleRow[column];
      const detectedType = detectType(sampleValue, column)

      const baseProps = {
        id: column,
        header: column,
        size: columnWidths[column],
        Header: ({ column }) => (
          <Tooltip title={column.columnDef.header} arrow>
            <div>{column.columnDef.header}</div>
          </Tooltip>
        ),
      };

      if (detectedType === 'number' || declaredType?.includes("int") || declaredType?.includes("float") && !["Unit Number", "Registration Number"].includes(column)) {
        const isManufacturerColumn = column === "Manufacturer";

        tempColumns.push({
          ...baseProps,
          accessorFn: (row) => {
            const val = row[column];
            return val == null ? null : parseFloat(val);
          },
          enableColumnFilter: !isManufacturerColumn,
          filterVariant: isManufacturerColumn ? undefined : 'range',
          filterFn: isManufacturerColumn ? undefined : 'between',
          type: 'number',
          Cell: ({ row }) => {
            const rawValue = row.original[column];
            const num = parseFloat(rawValue);
            const isPhoneColumn = /Phone|mobile|contact|cell/i.test(column);

            if (isPhoneColumn) {
              // Extract only digits
              const digits = rawValue ? rawValue.replace(/\D/g, '') : '';

              // Format as (XXX) XXX-XXXX if 10 digits
              let displayValue = '';
              if (digits.length === 10) {
                displayValue = `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
              } else if (digits.length === 11 && digits.startsWith('1')) {
                // Handle numbers with leading country code (+1)
                const localDigits = digits.slice(1);
                displayValue = `(${localDigits.slice(0, 3)}) ${localDigits.slice(3, 6)}-${localDigits.slice(6)}`;
              } else {
                displayValue = rawValue; // fallback if not 10 digits
              }

              return (
                <Box sx={{
                  width: "100%",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  fontSize: "12px",
                  fontWeight: 400
                }}>
                  {displayValue}
                </Box>
              );
            }

            if (title === "Requests" && column === "Ticket No.") {
              const developer_status = row.original?.["Developer *"];
              const service_provider_status = row.original?.["Service Provider *"];
              const quotation_status = row.original?.["Quotation Status"];
              const is_paid_by_developer = row.original?.["is_paid_by_developer"];
              const request_raised_by = row.original?.["request_raised_by"];
              const ticketNo = isNaN(num) ? null : num;
              const route = `/request/comments/${ticketNo}`;


              return (
                <Box
                  className="cursor-pointer w-full flex justify-end items-center relative"
                  onClick={() => navigate(route, { state: { developer_status, service_provider_status, quotation_status, is_paid_by_developer, request_raised_by } })}
                >


                  <Box className="flex justify-end items-center gap-[10px] min-w-[50px]">

                    <Box sx={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                      <EditIcon
                        style={{
                          marginLeft: '5px',
                          verticalAlign: 'middle',
                          color: '#3B73B9',
                          fontSize: '12px',
                        }}
                      />

                      {/* NEW Badge - only on the latest ticket */}

                    </Box>


                    {/* Ticket Number */}
                    <RenderCustomCell value={ticketNo} width={baseProps.size} isNumber={true} />
                  </Box>
                </Box>
              );
            } else if (column === "Manufacturer") {
              if (num) {
                return (
                  <Checkbox
                    size="small"
                    checked={Boolean(num)}
                    sx={{
                      transform: "scale(0.8)",
                      padding: "2px",
                    }}
                  />

                );
              }
            } else if (column === "Registration Number") {
              return (
                <RenderCustomCell
                  value={rawValue ?? ''}
                  width={baseProps.size}
                  isNumber={false}   // ← important!
                />
              );
            } else {
              return <RenderCustomCell value={isNaN(num) ? null : num} width={baseProps.size} isNumber={true} />;
            }
          },
        });
      } else if (detectedType === 'date' || declaredType?.includes("datetime") || column === "Created At" || column === "Submitted At" || column === "Updated At" || column.endsWith(" Date")) {
        tempColumns.push({
          ...baseProps,
          accessorFn: (row) => {
            const val = row[column];
            return val ? new Date(val) : null;
          },
          filterVariant: 'date-range',
          filterFn: 'betweenInclusive',
          Cell: ({ row }) => {
            const rawValue = row.original?.[column];
            let value = rawValue || '';
            const isLikelyDateTime = typeof value === 'string' &&
              (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}$/.test(value) || column === "Created At" || column === "Submitted At" || column === "Updated At");

            if (isLikelyDateTime) {
              value = dayjs(value).format("DD-MMM-YYYY HH:mm:ss");
            } else {
              value = value ? dayjs(value).format("DD-MMM-YYYY") : '';
            }
            return <RenderCustomCell value={value} width={baseProps.size} isNumber={false} />
          },
        });
      } else {
        tempColumns.push({
          ...baseProps,
          accessorFn: (row) => String(row[column] ?? ''),
          filterVariant: 'multi-select',
          filterFn: 'multiSelect',
          Cell: ({ row }) => {
            const value = row.original[column];
            const isPhoneColumn = /Phone|mobile|contact|cell/i.test(column);

            if (isPhoneColumn) {
              // Extract only digits
              const digits = value ? value.replace(/\D/g, '') : '';

              // Format as (XXX) XXX-XXXX if 10 digits
              let displayValue = '';
              if (digits.length === 10) {
                displayValue = `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
              } else if (digits.length === 11 && digits.startsWith('1')) {
                // Handle numbers with leading country code (+1)
                const localDigits = digits.slice(1);
                displayValue = `(${localDigits.slice(0, 3)}) ${localDigits.slice(3, 6)}-${localDigits.slice(6)}`;
              } else {
                displayValue = value; // fallback if not 10 digits
              }

              return (
                <Box sx={{
                  width: "100%",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  fontSize: "12px",
                  fontWeight: 400
                }}>
                  {displayValue}
                </Box>
              );
            }
            if (title === "Requests" && ["Developer *", "Insurance Provider *", "Service Provider *", "Quotation Status"].includes(column)) {
              return (
                <StatusBadge status={value} className='status_badge'>
                  {value}
                </StatusBadge>
              );
            }

            return <RenderCustomCell value={value} width={baseProps.size} isNumber={false} />;
          },
        });
      }
    });

    if (title === "Dashboard" && isTabChanged) {
      resetButtonRef?.current?.click();
    }

    setColumns(tempColumns);
    setData(tableRows);
    setFilteredData(filteredTableRows);
    setIsDataChanged(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps



    setIsDataChanged(false);
  }, [tableData, title]);

  useImperativeHandle(ref, () => ({
    setFilteredData,
    handleAddRow
  }));

  const handleEnterPress = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      searchButtonRef?.current?.click();
    }
  };

  const handleShowGlobalFilterTextField = () => {
    if (showGlobalFilterTextField) {
      setShowGlobalFilterTextField(false);
      handleClearGlobalFilter();
    } else {
      setShowGlobalFilterTextField(true);
      setTimeout(() => searchInputRef.current.focus(), 0);
    }
  };


  const handleGlobalFilterValueChange = (event) => {
    let { value } = event.target;
    let inputFieldValue = value;               // what the user sees in the input box

    const trimmed = value.trim();
    // Detect date-like strings
    const looksLikeDate =
      /^\d{1,4}[\/\-\.]\d{1,2}[\/\-\.]\d{1,4}$/.test(trimmed) ||
      /^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}$/.test(trimmed) ||
      /^[A-Za-z]{3}\s[A-Za-z]{3}\s\d{1,2}\s\d{4}\s\d{2}:\d{2}:\d{2}\sGMT[+\-]\d{4}.*$/.test(trimmed);

    if (looksLikeDate && title !== "Requests") {
      const parsed = dayjs.utc(trimmed);

      if (parsed.isValid()) {
        value = parsed.format('ddd, DD MMM YYYY HH:mm:ss [GMT]');
        inputFieldValue = value; // optional: show same in input
      } else {
        inputFieldValue = dayjs(trimmed).format("DD-MMM-YYYY HH:mm:ss");
      }
    }
    // This is the "else" part you asked for — when title IS "Requests"
    else if (looksLikeDate && title === "Requests") {
      const parsed = dayjs(trimmed); // no .utc() needed — local parsing is more flexible

      if (parsed.isValid()) {
        value = parsed.format('YYYY-MM-DD');           // This is sent to filter
        inputFieldValue = parsed.format('DD-MMM-YYYY'); // This is shown to user
      }
    }

    setGlobalFilterValue(value);
    setGlobalFilterInputValue(inputFieldValue);

    if (!value) {
      setFilteredData(data);
    }
  };


  const handleClearGlobalFilter = () => {
    setGlobalFilterValue("");
    setGlobalFilterInputValue("")
    setFilteredData(data);
  };

  const handleResetTable = (table) => {
    table.resetSorting();
    table.resetColumnFilters();
    table.resetPagination();
  };

  /* FORM HANDLERS */
  const handleEditRow = (row) => {
    setRowType("Existing");
    if (doesContainDropdowns) {
      handleGetRecord(row);
      setDeletedRowFileIds([])
      if (!["User Management", "Snag List"].includes(title))
        setShowModal(true);
    } else {
      setSelectedRow(row);
      setShowModal(true);
    }
  };

  const handleAddRow = () => {
    setRowType("New");
    setShowModal(true);
  };

  const handleSubmitEditedRow = (row, newFiles = [], deletedRowFileIds = []) => {
    handleUpdateRecord(row, newFiles, deletedRowFileIds);
    handleCloseModal();
  };

  const handleSubmitAddedRow = (row, newFiles = []) => {
    handleAddRecord(row, newFiles);
    handleCloseModal();
  };

  const handleCloseModal = () => {
    setRecordToEdit(null);
    setShowModal(false);
    setSelectedRow({});
    setUploadedFiles([]);
  };

  // useEffect(() => {
  //   if (deletedRowFileIds.length > 0) {
  //     const updatedFiles = files.filter(file => !deletedRowFileIds.includes(file.file.id)) || [];
  //     setFiles(updatedFiles);
  //   }
  // }, [deletedRowFileIds, files, setFiles]);

  useEffect(() => {
    if (recordToEdit) {
      setSelectedRow(recordToEdit);
      setRowType("Existing");
    }
  }, [recordToEdit]);

  return (
    <div className="h-full w-full">
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <MaterialReactTable table={table} />
      </LocalizationProvider>
      {showModal && (
        <Form
          show={showModal}
          modalMaxWidth={modalMaxWidth}
          title={title}
          isLoading={isEditableRecordLoading}
          columns={formColumns || []}
          actionType={actionType}
          selectedRow={selectedRow}
          dropdowns={dropdowns}
          setDropdowns={setDropdowns}
          notObjectDropdowns={notObjectDropdowns}
          multiSelectFields={multiSelectFields}
          requiredFields={requiredFields}
          fieldsToDropOnForm={fieldsToDropOnForm}
          rowType={rowType}
          allowFileUpload={allowFileUpload}
          docTitles={docTitles}
          docTypes={docTypes}
          newFiles={newFiles}
          dateFields={dateFields}
          multilineFields={multilineFields}
          uploadedFiles={uploadedFiles}
          setIsLoading={() => { }}
          setShowAlert={() => { }}
          setAlertMessage={() => { }}
          setAlertType={() => { }}
          setDocTitles={setDocTitles}
          setDocTypes={setDocTypes}
          setNewFiles={setNewFiles}
          setUploadedFiles={setUploadedFiles}
          deletedRowFileIds={deletedRowFileIds}
          setDeletedRowFileIds={setDeletedRowFileIds}
          handleSubmitEditedRow={handleSubmitEditedRow}
          handleSubmitAddedRow={handleSubmitAddedRow}
          handleClose={handleCloseModal}
          logOut={logOut}
        />
      )}
    </div>
  );
});

export default memo(MaterialReactDataTable);