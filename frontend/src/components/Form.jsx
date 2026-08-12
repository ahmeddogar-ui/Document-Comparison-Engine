/* eslint-disable no-unused-vars */
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import TextField from '@mui/material/TextField';
import {
    Dialog, DialogTitle, DialogContent, DialogActions,
    Checkbox, FormControlLabel, Divider, Typography, Box, IconButton,
    Accordion, AccordionSummary, AccordionDetails,
} from "@mui/material";
import AddBoxIcon from '@mui/icons-material/AddBox';
import CloseIcon from '@mui/icons-material/Close';
import DeleteIcon from '@mui/icons-material/Delete';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import Backdrop from '@mui/material/Backdrop';
import VirtualizedAutocomplete from './Autocomplete';
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import Logo from '../assets/logo.png';
import FileUploader from './FileUploader';
import dayjs from 'dayjs';
import { DesktopDatePicker, LocalizationProvider } from '@mui/x-date-pickers';
import useUser from '../hooks/useUser';
import { roles } from '../constants/roles.constant';
import axios from 'axios';
import { abortController } from '../utils/abortController';
import Alert from './Alert';
import Loader from './Loader';

const Form = ({
    show = false,
    modalMaxWidth = 'md',
    title = "",
    isLoading = false,
    columns = [],
    actionType = "Add",
    selectedRow = {},
    requiredFields = [],
    fieldsToDropOnForm = [],
    dropdowns = {},
    notObjectDropdowns = [],
    multiSelectFields = [],
    rowType = null,
    uploadedFiles = [],
    deletedRowFileIds = [],
    docTitles = [],
    docTypes = [],
    dateFields = [],
    multilineFields = [],
    setDropdowns = () => { },
    setDocTitles = () => { },
    setDocTypes = () => { },
    setDeletedRowFileIds = () => { },
    handleSubmitEditedRow = () => { },
    handleSubmitAddedRow = () => { },
    handleClose = () => { }
}) => {

    // API VARIABLES 
    const [isDropdownListLoading, setIsDropdownListLoading] = useState(false);
    const [showAlert, setShowAlert] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState("");

    const submitButtonRef = useRef(null);
    const [initialFormData, setInitialFormData] = useState({});
    const [formData, setFormData] = useState({});
    const [newFiles, setNewFiles] = useState([]);
    const [expandedPanel, setExpandedPanel] = useState(null);

    /* AUTHENTICATION VARIABLES */
    const currentUser = useUser();
    const isDeveloperRole = currentUser?.role === roles[2];
    const isAdminRole = currentUser?.role === roles[7];

    // REF VARIABLES 
    const formRef = useRef(null);
    const originalDataRef = useRef({});
    const hasAutoFilledBuilding = useRef(false);

    // VALIDATION VARIABLES
    const [triggerValidation, setTriggerValidation] = useState(false);


    const WARRANTY_FIELDS = ["Warranty Years", "Warranty Start Date", "Warranty Expiry Date", "Terms and Conditions"];


    const calculateExpiryDate = (startDate, years) => {
        if (!startDate || !dayjs.isDayjs(startDate) || !startDate.isValid() || years == null || years < 0) {
            return null;
        }
        return startDate.add(years, 'year').endOf('day');
    };


    useEffect(() => {
        if (title !== "Installation") return;

        const start = formData["Warranty Start Date"] ? dayjs(formData["Warranty Start Date"]) : dayjs();
        const years = formData["Warranty Years"];

        if (start && start.isValid() && years != null && years >= 0) {
            const expiry = calculateExpiryDate(start, Number(years));
            const formatted = expiry ? expiry.format("YYYY-MM-DD HH:mm:ss") : null;

            if (formatted !== formData["Warranty Expiry Date"]) {
                setFormData(prev => ({ ...prev, "Warranty Expiry Date": formatted }));
            }
        } else {
            // Clear expiry if inputs are invalid
            if (formData["Warranty Expiry Date"] !== null) {
                setFormData(prev => ({ ...prev, "Warranty Expiry Date": null }));
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formData["Warranty Start Date"], formData["Warranty Years"], title]);

    useEffect(() => {

        const initialFormCountryObj = initialFormData["Country Name"];
        const formCountryObj = formData["Country Name"];
        const countryId = isDeveloperRole ? currentUser?.country?.id : formCountryObj?.id;

        if (title !== "City" && (initialFormCountryObj?.id !== formCountryObj?.id)) {
            handleChange("City Name", null);
        }
        // Reset cities if no country selected
        if (!countryId) {
            setDropdowns(prev => ({ ...prev, "City Name": [] }));

            return;
        }

        const fetchCitiesByCountry = async () => {
            setIsDropdownListLoading(true)
            try {
                // Choose the correct endpoint based on your backend
                const res = await axios.get(
                    `/api/CitiesList/${countryId}`, // Option 1: query param
                    // OR: `/api/CitiesByCountry/${countryId}`,      // Option 2: path param
                    { signal: abortController.signal }
                );
                setIsDropdownListLoading(false)
                if (res.status === 200) {
                    setDropdowns(prev => ({
                        ...prev,
                        "City Name": res.data || []
                    }));
                }
            } catch (err) {
                setIsDropdownListLoading(true)
                if (axios.isCancel(err)) return;
                console.error("Failed to load cities for country", countryId, err);
                setDropdowns(prev => ({ ...prev, "City Name": [] }));
            }
        };

        fetchCitiesByCountry();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formData["Country Name"]?.id, initialFormData["Country Name"]?.id, isDeveloperRole, title]); // Re-run when country changes

    useEffect(() => {
        if (!show) return;

        let initial;

        if (rowType === "New" || Object.keys(selectedRow).length === 0) {
            initial = (selectedRow && Object.keys(selectedRow).length > 0)
                ? selectedRow
                : {};
        } else {
            initial = selectedRow;
        }

        setFormData(initial);
        setInitialFormData(initial)
        originalDataRef.current = JSON.parse(JSON.stringify(initial));

        // Auto-open the LAST Other Address (if any)
        const addresses = initial["Other Addresses"] || [];
        if (addresses.length > 0) {
            setExpandedPanel(addresses.length - 1);   // 👈 open the last accordion
        } else {
            setExpandedPanel(null);
        }

    }, [show, selectedRow, rowType]);

    console.log(formData, selectedRow, 'formdata')

    useEffect(() => {
        if (title !== "Unit") return;

        const selectedListing = formData["Listing Name"];

        const fetchBuildingData = async () => {
            try {

                const response = await axios.get(
                    `/api/GetPropertyBuilding/${selectedListing.id}/${currentUser?.developer_id}`,
                    { signal: abortController.signal }
                );

                if (response.status === 200) {
                    const building = response.data?.building;

                    if (building) {
                        // Compare formData and building values
                        const fieldsToCheck = ["Location", "City Name", "Property Type", "Strata"];

                        const isSame = fieldsToCheck.every(
                            (key) =>
                                (formData[key] ?? null) === (building[key] ?? null)
                        );

                        if (isSame) {
                            return;
                        }

                        // ✅ Only update when different
                        setFormData(prev => ({
                            ...prev,
                            "Location": building["Location"] || null,
                            "City Name": building["City Name"] || null,
                            "Property Type": building["Property Type"] || null,
                            "Strata": building["Strata"] || null,
                        }));

                        hasAutoFilledBuilding.current = true;
                    }
                }

            } catch (err) {
                if (!axios.isCancel(err)) console.error(err);
            } finally {
                // setIsListingDataLoading(false);
            }
        };

        fetchBuildingData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        // eslint-disable-next-line react-hooks/exhaustive-deps
        formData["Listing Name"]?.id,
        title,
        currentUser?.developer_id
    ]);


    const convertToDayJsObject = (date) => {
        return date ? dayjs(date) : null;
    };

    const formatDateValue = (value) => {
        return value && dayjs(value).isValid()
            ? dayjs(value).format("YYYY-MM-DD HH:mm:ss")
            : null;
    };

    const handleChange = (field, value) => {
        // Format date fields except "Warranty Expiry Date"
        if (dateFields.includes(field) && field !== "Warranty Expiry Date") {
            value = formatDateValue(value);
        }

        // Check if "Insurance provider company" field has a user assigned
        if (["Insurance Provider Company", "Strata"].includes(field) && !value?.isUserAssigned) {
            setAlertMessage("No user assigned to this company yet");
            setAlertType("warning");
            setShowAlert(true);
        }

        // Update form data
        setFormData((previousFormData) => ({
            ...previousFormData,
            [field]: value
        }));
    };


    const updateAddressField = (index, field, value) => {
        setFormData(prev => {
            const addresses = [...(prev["Other Addresses"] || [])];
            addresses[index] = { ...addresses[index], [field]: value };
            return { ...prev, "Other Addresses": addresses };
        });
    };

    const addNewAddress = () => {
        const addresses = formData["Other Addresses"] || [];

        if (expandedPanel === null) {
            createAndOpenNewAddress();
            return;
        }

        const currentAccordion = document.querySelectorAll(".MuiAccordion-root")[expandedPanel];
        if (!currentAccordion) {
            createAndOpenNewAddress();
            return;
        }

        const validationOrder = [
            { key: "label" },
            { key: "address_line1" },
            { key: "address_line2" },
            { key: "City Name" },
            { key: "postal_code" },
            { key: "phone" },
        ];

        let firstInvalidInput = null;

        for (const field of validationOrder) {
            let input = currentAccordion.querySelector(`[data-field = "${field.key}"]`);

            // For "City Name" (autocomplete) handle differently
            const isValid = field.key === "City Name"
                ? !!addresses[expandedPanel]?.["City Name"]?.id
                : input?.value?.trim() !== "";

            if (!isValid) {
                firstInvalidInput = input;

                if (input) {
                    input.focus();
                    input.reportValidity();
                    input.classList.add("force-invalid");
                }

                break;
            }
        }

        if (firstInvalidInput) {
            firstInvalidInput.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }

        // All good → create new address
        createAndOpenNewAddress();
    };

    const createAndOpenNewAddress = () => {
        setFormData(prev => {
            const newAddresses = [...(prev["Other Addresses"] || [])];
            const newIndex = newAddresses.length;

            newAddresses.push({
                label: "",
                address_line1: "",
                address_line2: "",
                "City Name": null,
                postal_code: "",
                phone: ""
            });

            setTimeout(() => setExpandedPanel(newIndex), 100);

            return { ...prev, "Other Addresses": newAddresses };
        });
    };

    const removeAddress = (index) => {
        setFormData(prev => ({
            ...prev,
            "Other Addresses": prev["Other Addresses"].filter((_, i) => i !== index)
        }));
        if (expandedPanel === index) {
            setExpandedPanel(null);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setTriggerValidation(true);

        if (formRef.current) {

            if (!formRef.current.reportValidity()) {
                return;
            }
        }

        if (title === "Company") {

            // === NEW: File Upload Validation ===
            const hasDocuments = newFiles.length > 0 || uploadedFiles.some(file => !deletedRowFileIds.includes(file.company_document_id));

            if (!hasDocuments) {
                console.log('called')
                setAlertMessage("Please upload at least one document.")
                setAlertType("error")
                setShowAlert(true)
                return;
            }
            // / --- FILE SIZE VALIDATION ---
            const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
            const MAX_TOTAL_SIZE = 50 * 1024 * 1024; // 50MB

            // Check individual new files
            const invalidFile = newFiles.find(f => f.size > MAX_FILE_SIZE);
            if (invalidFile) {
                setAlertMessage(`File "${invalidFile.name}" exceeds the maximum size of ${MAX_FILE_SIZE / (1024 * 1024)} MB.`);
                setAlertType("error")
                setShowAlert(true)
                return;
            }

            // Check total size
            const totalSize = newFiles.reduce((acc, f) => acc + (f.size || 0), 0) +
                uploadedFiles
                    .filter(f => !deletedRowFileIds.includes(f.company_document_id))
                    .reduce((acc, f) => acc + (f.size || 0), 0);

            if (totalSize > MAX_TOTAL_SIZE) {
                setAlertMessage(`Total file size exceeds the maximum limit of ${MAX_TOTAL_SIZE / (1024 * 1024)} MB.`);
                setAlertType("error")
                setShowAlert(true)
                return;
            }
        }

        // Clean up last empty address
        let finalAddresses = formData["Other Addresses"] || [];
        const last = finalAddresses[finalAddresses.length - 1];
        if (last && !last.address_line1 && !last["City Name"]) {
            finalAddresses = finalAddresses.slice(0, -1);
        }

        const payload = {
            ...formData,
            ...(title === "Company" ? { "Other Addresses": finalAddresses } : {})
        };

        if (rowType === "Existing") {
            handleSubmitEditedRow(payload, newFiles, deletedRowFileIds);
        } else {
            handleSubmitAddedRow(payload, newFiles);
        }
    };

    const handleFileChange = (e) => {
        const files = Array.from(e.target.files);

        setNewFiles(prev => [...prev, ...files]);

        const newTitles = { ...docTitles };
        const newTypes = { ...docTypes };

        files.forEach(file => {
            const cleanName = file.name?.replace(/\.[^/.]+$/, "")?.replace(/[_-]/g, " ");
            newTitles[file.name] = newTitles[file.name] || cleanName;
            newTypes[file.name] = newTypes[file.name] || "Other";
        });

        setDocTitles(newTitles);
        setDocTypes(newTypes);
    };
    const removeFile = (file) => {
        setNewFiles(prev => prev.filter(f => f !== file));
        setDocTitles(prev => { const { [file.name]: _, ...rest } = prev; return rest; });
        setDocTypes(prev => { const { [file.name]: _, ...rest } = prev; return rest; });
    };

    const prettifyLabel = (field) => field?.replace(/_/g, " ")?.replace(/\b\w/g, c => c.toUpperCase());

    const isDataChanged = () => {
        const formChanged = JSON.stringify(formData) !== JSON.stringify(originalDataRef.current);
        const filesChanged = newFiles.length > 0 || deletedRowFileIds.length > 0;
        return formChanged || filesChanged;
    };

    const shouldShowField = useCallback((col) => {
        // Only apply conditional logic on the "Company" form
        if (title !== "Company") return true;

        const companyTypeObj = formData["Company Type"];
        const companyType = typeof companyTypeObj === "object"
            ? companyTypeObj?.value
            : companyTypeObj;

        // Map of conditional fields → when they should appear
        const fieldRules = {
            "Law Firm": () => companyType === "Lawyer",
            "Lawyer License Number": () => companyType === "Lawyer",           // Renamed!
            "Service Provider Type": () => companyType === "Service Provider",
            "Developer License Number": () => companyType === "Developer"
        };

        // Apply rule if exists
        if (fieldRules[col]) {
            return fieldRules[col]();
        }

        // All other fields always show
        return true;
    }, [title, formData]);

    const handlePhoneChange = (e, col) => {
        const input = e.target;
        const rawValue = input.value;
        const cursorPos = input.selectionStart;

        const digits = rawValue.replace(/\D/g, "").slice(0, 10);

        const formatted = formatPhoneForDisplay(digits);

        let newCursorPos = cursorPos;

        const rawBeforeCursor = rawValue.slice(0, cursorPos).replace(/\D/g, "").length;
        let count = 0;
        newCursorPos = 0;

        for (let i = 0; i < formatted.length && count < rawBeforeCursor; i++) {
            if (/\d/.test(formatted[i])) count++;
            newCursorPos++;
        }

        setFormData(prev => ({ ...prev, [col]: digits }));

        setTimeout(() => {
            input.setSelectionRange(newCursorPos, newCursorPos);
        }, 0);

        if (!digits) {
            input.setCustomValidity('Phone number is required.');
        } else if (digits?.length < 10) {
            input.setCustomValidity('Phone number must be 10 digits (e.g. 4165551234).');
        } else {
            input.setCustomValidity('');
        }
    };

    // Format function
    const formatPhoneForDisplay = (digits) => {
        const part1 = digits?.slice(0, 3);
        const part2 = digits?.slice(3, 6);
        const part3 = digits?.slice(6, 10);

        if (digits?.length > 6) return `(${part1}) ${part2}-${part3}`;
        if (digits?.length > 3) return `(${part1}) ${part2}`;
        if (digits?.length > 0) return `(${part1}`;
        return '';
    };

    const AUTO_FILLED_FIELDS = ["Location", "City Name", "Property Type", "Strata"];

    const renderField = (col, i) => {
        const isAutoFilledField = hasAutoFilledBuilding?.current && AUTO_FILLED_FIELDS.includes(col);

        return Object.keys(dropdowns).includes(col) ? (
            <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }} key={i}>
                <VirtualizedAutocomplete
                    isMultiple={multiSelectFields.includes(col)}
                    isRequired={requiredFields.includes(col)}
                    isObject={!notObjectDropdowns.includes(col)}
                    isWritable={true}
                    filterOn={`Select ${prettifyLabel(col)}`}
                    options={dropdowns[col] || []}
                    selectedOptions={formData[col] || ""}
                    handleSelectChange={(_, v) => handleChange(col, v)}
                    isDisabled={isAutoFilledField}
                />
            </Grid>
        ) : dateFields.includes(col) ? (
            <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }} key={i}>
                <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <DesktopDatePicker
                        format="DD-MMM-YYYY"
                        className="date-picker w-100"
                        label={`Select ${prettifyLabel(col)}`}
                        readOnly={isAutoFilledField || col === "Warranty Expiry Date"}
                        value={convertToDayJsObject(formData[col]) || dayjs()}
                        onChange={(newValue) => {
                            if (!isAutoFilledField) {
                                handleChange(col, newValue?.isValid() ? newValue : null);
                            }
                        }}
                        slotProps={{
                            textField: {
                                size: "small",
                                required: requiredFields.includes(col),
                            },
                        }}
                    />
                </LocalizationProvider>
            </Grid>
        ) : (col === "Manufacturer") && (!isAdminRole && ["Service Provider", "Insurance Provider"].includes(formData?.["Company Type"])) ? (
            <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }} key={i} className="flex items-center">
                <FormControlLabel
                    control={
                        <Checkbox
                            checked={Boolean(formData[col])}
                            onChange={e => handleChange(col, e.target.checked)}
                        />
                    }
                    label="Is Manufacturer"
                />
            </Grid>
        ) : col === "year" ? (
            <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }} key={i}>
                <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <DesktopDatePicker
                        views={['year']}
                        label={`Select ${prettifyLabel(col)}`}
                        disabled={isAutoFilledField}
                        value={formData[col] ? dayjs(formData[col], "YYYY") : null}
                        onChange={(v) => !isAutoFilledField && handleChange(col, v?.year())}
                        slotProps={{
                            textField: {
                                size: "small",
                                required: requiredFields.includes(col),
                            },
                        }}
                    />
                </LocalizationProvider>

            </Grid>
        ) : col === "Warranty Years" ? (
            <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }} key={i}>
                <TextField
                    fullWidth
                    size="small"
                    label={prettifyLabel(col)}
                    type="number"
                    value={formData[col] ?? ""}
                    required={requiredFields.includes(col)}
                    disabled={isAutoFilledField}
                    InputProps={{
                        inputProps: {
                            min: 0,         // Prevents browser from accepting values < 0
                            step: 1,        // Optional: only whole numbers
                        },
                    }}
                    onChange={(e) => {
                        if (isAutoFilledField) return;

                        const val = e.target.value;
                        const num = val === "" ? null : Number(val);

                        // Extra safety: block negative values even if someone pastes them
                        if (num !== null && num < 0) return;

                        handleChange(col, num);
                    }}
                    // Block the minus key completely
                    onKeyDown={(e) => {
                        if (e.key === "-" || e.key === "e" || e.key === "E") {
                            e.preventDefault();
                        }
                    }}
                />
            </Grid>
        ) : multilineFields.includes(col) ? (
            <Grid size={{ xs: 12 }} key={i}>
                <TextField
                    fullWidth
                    size="small"
                    label={prettifyLabel(col)}
                    multiline
                    minRows={3}
                    maxRows={8}
                    value={formData[col] || ""}
                    required={requiredFields.includes(col)}
                    disabled={isAutoFilledField}
                    onChange={(e) => !isAutoFilledField && handleChange(col, e.target.value)}
                />
            </Grid>
        ) : col.toLowerCase() === "phone" ?
            <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }} key={i}>
                <TextField
                    label={prettifyLabel(col)}
                    placeholder="(416) 555-1234"
                    fullWidth
                    required
                    value={formatPhoneForDisplay(formData[col])} // display formatted value
                    slotProps={{
                        input: {
                            maxLength: 14, // account for formatting chars ((), space, -)
                            inputMode: 'numeric',
                            pattern: '[2-9][0-9]{9}', // optional browser enforcement
                            style: isAutoFilledField ? { backgroundColor: "#f5f5f5" } : {}
                        },
                    }}
                    onChange={(e) => handlePhoneChange(e, col)}
                />
            </Grid> : col !== "Manufacturer" && (
                <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }} key={i}>
                    <TextField
                        fullWidth
                        size="small"
                        label={prettifyLabel(col)}
                        value={formData[col] || ""}
                        required={requiredFields.includes(col)}
                        disabled={isAutoFilledField}
                        InputProps={{
                            readOnly: isAutoFilledField,
                            style: isAutoFilledField ? { backgroundColor: "#f5f5f5" } : {}
                        }}
                        inputProps={{
                            // Optional: add data attribute for easier testing/selecting
                            "data-field": col,
                        }}
                        onChange={(e) => {
                            if (isAutoFilledField) return;

                            const input = e.target;
                            const value = input.value;
                            let isValid = true;
                            let errorMessage = "";

                            // ————————————————
                            // Smart Validation Logic
                            // ————————————————

                            // 1. Name fields (any column containing "name", case-insensitive)
                            //                             if (col !== "Company Name" && col.toLowerCase().includes("name")) {
                            //                                 const nameRegex = /(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[!"#$%&'()*+,-./:;<=>?@[\\\]^_`{|}~]).{8,}/;
                            // ;

                            //                                 const trimmedValue = value?.trim();

                            //                                 if (!trimmedValue) {
                            //                                     errorMessage = `${prettifyLabel(col)} is required.`;
                            //                                     isValid = false;
                            //                                 } else if (!nameRegex.test(trimmedValue)) {
                            //                                     errorMessage = `Invalid ${prettifyLabel(col).toLowerCase()}. Only letters, spaces, hyphens (-), and apostrophes (') are allowed (e.g., O'Connor, María José).`;
                            //                                     isValid = false;
                            //                                 }
                            //                             }


                            // 2. Email field validation
                            if (col.toLowerCase().includes("email")) {
                                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

                                if (!value) {
                                    errorMessage = "Email address is required.";
                                    isValid = false;
                                } else if (!emailRegex.test(value)) {
                                    errorMessage =
                                        "Please enter a valid email address (e.g. user@example.com).";
                                    isValid = false;
                                }
                            }

                            // 3. Phone field detection (optional bonus)
                            else if (col.toLowerCase().includes("phone")) {
                                const digits = value.replace(/\D/g, "");
                                if (!value) {
                                    errorMessage = "Phone number is required.";
                                    isValid = false;
                                } else if (digits.length > 0 && digits.length < 10) {
                                    errorMessage = "Phone number must be 10 digits.";
                                    isValid = false;
                                }
                            }

                            // ————————————————
                            // Apply validity + update state
                            // ————————————————
                            if (!isValid) {
                                input.setCustomValidity(errorMessage);
                            } else {
                                input.setCustomValidity("");
                            }

                            // Trigger HTML5 validation visual feedback
                            input.reportValidity?.();

                            // Always update the form data (even if invalid — user is typing)
                            handleChange(col, value);
                        }}
                        // Optional: show error state visually
                        error={Boolean(formData[`${col}_error`])}
                        helperText={formData[`${col}_error`]}
                    />
                </Grid>
            );
    };

    const addresses = formData["Other Addresses"] || [];

    return (
        <Dialog open={show} onClose={handleClose} fullWidth maxWidth={modalMaxWidth}>
            <Box sx={{ display: 'flex' }}>

                <Box sx={{ display: { xs: "none", md: "flex" }, flex: { md: '0 0 30%', lg: '0 0 25%' }, bgcolor: "#AAE0DD", justifyContent: "center", alignItems: "center", p: 4, position: "sticky", top: 0, maxHeight: "90vh" }}>
                    <img src={Logo} alt="Logo" style={{ width: '180px', height: "auto" }} />
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', width: "100%", position: 'relative' }}>
                    <Backdrop open={isLoading} sx={{ color: '#fff', position: 'absolute', zIndex: 10 }}>
                        <Loader />
                    </Backdrop>
                    <Alert show={showAlert} message={alertMessage} type={alertType} setShow={setShowAlert} />
                    <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 20, bgcolor: "#fff" }} className='!py-[5px]'>
                        <Typography variant="h6">
                            {rowType === "Existing" ? `Edit ${title}` : `${actionType} ${title}`}
                        </Typography>
                        <IconButton onClick={handleClose} className='w-auto'
                            sx={{
                                position: {
                                    xs: "absolute",
                                },
                                top: {
                                    xs: "8px",
                                },
                                right: {
                                    xs: "5px",
                                    sm: "15px",
                                },
                            }}

                        >
                            <CloseIcon />
                        </IconButton>
                    </DialogTitle>

                    <DialogContent sx={{ overflowY: "auto", flex: 1 }} className='!pb-[5px]'>
                        <form ref={formRef} onSubmit={handleSubmit}>
                            <Grid container spacing={"10px"} sx={{ paddingTop: "8px" }} alignItems="center">
                                {columns
                                    .filter(c =>
                                        !fieldsToDropOnForm.includes(c) &&
                                        !WARRANTY_FIELDS.includes(c)
                                    )
                                    .filter(shouldShowField)
                                    .map(renderField)}
                            </Grid>

                            {title === "Installation" && (
                                <>
                                    <Divider sx={{ m: "10px", fontSize: "10px !important" }}><Typography variant="h6" sx={{ fontSize: "15px !important" }}>{rowType === "Existing" ? "Edit Warranty" : "Add Warranty"}</Typography></Divider>

                                    <Grid container spacing={"10px"} className="items-start autocomplete pt-[10px]">
                                        {WARRANTY_FIELDS.map((col, i) => renderField(col, i))}
                                    </Grid>

                                </>
                            )}
                            {title === "Company" && (
                                <>
                                    <Divider sx={{ m: "10px", fontSize: "10px !important" }}>
                                        <Typography variant="h6" sx={{ fontSize: "15px !important" }}>
                                            Head Office Address
                                        </Typography>
                                    </Divider>

                                    <Grid container spacing={"10px"}>

                                        <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }}>
                                            <TextField fullWidth size="small" label="Address Line 1" required
                                                value={formData["Head Office Line 1"] || ""}
                                                onChange={e => handleChange("Head Office Line 1", e.target.value)}
                                            />
                                        </Grid>

                                        <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }}>
                                            <TextField fullWidth size="small" label="Address Line 2"
                                                value={formData["Head Office Line 2"] || ""}
                                                onChange={e => handleChange("Head Office Line 2", e.target.value)}
                                            />
                                        </Grid>

                                        <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }}>
                                            <VirtualizedAutocomplete
                                                isLoading={isDropdownListLoading}
                                                filterOn={"Select City Name"}
                                                isRequired
                                                isObject
                                                isWritable={true}
                                                options={dropdowns["City Name"] || []}
                                                selectedOptions={formData["City Name"]}
                                                handleSelectChange={(_, v) => handleChange("City Name", v)}
                                            />
                                        </Grid>

                                        <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }}>
                                            <TextField
                                                fullWidth
                                                size="small"
                                                label="Postal Code"
                                                placeholder="Enter 6-character code"
                                                required
                                                value={formData["Head Office Postal Code"] || ""}
                                                onChange={(e) => {
                                                    const input = e.target;
                                                    let value = input.value.toUpperCase(); // Optional: force uppercase

                                                    // Allow only alphanumeric characters, max 6
                                                    const alphanumeric = value.replace(/[^A-Z0-9]/gi, "").slice(0, 6);

                                                    // Update form state
                                                    setFormData(prev => ({
                                                        ...prev,
                                                        ["Head Office Postal Code"]: alphanumeric
                                                    }));

                                                    // Validation
                                                    if (!alphanumeric) {
                                                        input.setCustomValidity("Postal code is required.");
                                                    } else if (alphanumeric.length < 6) {
                                                        input.setCustomValidity("Postal code must be exactly 6 characters.");
                                                    } else {
                                                        input.setCustomValidity("");
                                                    }

                                                    // Trigger validation update
                                                    input.reportValidity();
                                                }}
                                                InputProps={{
                                                    maxLength: 6,
                                                    inputMode: "text", // Better for alphanumeric than "numeric"
                                                    // Optional: add pattern for HTML5 validation
                                                    pattern: "[A-Za-z0-9]{6}"
                                                }}
                                            />


                                        </Grid>

                                        <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }}>
                                            <TextField
                                                name="phone"
                                                label="Head Office Phone Number"
                                                placeholder="(416) 555-1234"
                                                fullWidth
                                                required
                                                value={formatPhoneForDisplay(formData.phone)} // display formatted value
                                                slotProps={{
                                                    input: {
                                                        maxLength: 14, // account for formatting chars ((), space, -)
                                                        inputMode: 'numeric',
                                                        pattern: '[2-9][0-9]{9}', // optional browser enforcement
                                                    },
                                                }}
                                                onChange={(e) => handlePhoneChange(e, 'phone')}
                                            />
                                        </Grid>
                                    </Grid>

                                    <Divider sx={{ mt: "10px", fontSize: "10px !important" }}>
                                        <Typography variant="h6" sx={{ fontSize: "15px !important" }}>
                                            Other Addresses
                                        </Typography>
                                    </Divider>

                                    <Grid size={12} sx={{ textAlign: 'right' }}>
                                        <IconButton
                                            color="primary"
                                            onClick={addNewAddress}
                                        >
                                            <AddBoxIcon
                                                fontSize="medium"
                                                sx={{ color: '#0C969C' }}
                                            />
                                        </IconButton>
                                    </Grid>

                                    {addresses.map((addr, index) => (
                                        <Accordion
                                            key={index}
                                            expanded={expandedPanel === index}
                                            onChange={(_, expanded) => setExpandedPanel(expanded ? index : null)}
                                            sx={{ bgcolor: '#F5FFFE !important', margin: '5px 0px !important' }}
                                        >
                                            <AccordionSummary expandIcon={<ExpandMoreIcon />}
                                                sx={{
                                                    minHeight: 32,
                                                    height: 32,
                                                    '& .MuiAccordionSummary-content': {
                                                        margin: 0,
                                                        py: 0.2
                                                    }
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', width: '100%', pr: 2 }}>

                                                    <Typography className='!text-[15px]'>
                                                        {addr.label || 'New Address ' + (index + 1)}
                                                    </Typography>

                                                    {addresses.length > 0 && (
                                                        <IconButton color="error" size="small" onClick={(e) => { e.stopPropagation(); removeAddress(index); }}>
                                                            <DeleteIcon fontSize="small" />
                                                        </IconButton>
                                                    )}
                                                </Box>
                                            </AccordionSummary>
                                            <AccordionDetails>
                                                <Grid container spacing={"10px"}>

                                                    <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            label="Label"
                                                            placeholder="Label"
                                                            required
                                                            inputProps={{ 'data-field': 'label' }}
                                                            value={addr.label || ""}
                                                            onChange={e => updateAddressField(index, "label", e.target.value || "")}
                                                        />
                                                    </Grid>

                                                    <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            label="Address Line 1"
                                                            placeholder="Address Line 1"
                                                            required
                                                            inputProps={{ 'data-field': 'address_line1' }}
                                                            value={addr.address_line1 || ""}
                                                            onChange={e => updateAddressField(index, "address_line1", e.target.value)}
                                                        />
                                                    </Grid>

                                                    <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            label="Address Line 2"
                                                            placeholder="Address Line 2"
                                                            inputProps={{ 'data-field': 'address_line2' }}
                                                            value={addr.address_line2 || ""}
                                                            onChange={e => updateAddressField(index, "address_line2", e.target.value)}
                                                        />
                                                    </Grid>

                                                    <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }}>
                                                        <VirtualizedAutocomplete
                                                            isLoading={isDropdownListLoading}
                                                            filterOn="Select City Name"
                                                            isRequired
                                                            isObject
                                                            isWritable={true}
                                                            options={dropdowns["City Name"] || []}
                                                            selectedOptions={addr["City Name"]}
                                                            handleSelectChange={(_, v) => updateAddressField(index, "City Name", v)}
                                                        />
                                                    </Grid>

                                                    <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            label="Postal Code"
                                                            placeholder="Enter 6-character code"
                                                            required
                                                            value={addr.postal_code || ""}
                                                            onChange={(e) => {
                                                                const input = e.target;
                                                                let value = input.value.toUpperCase(); // Convert to uppercase for consistency

                                                                // Keep only letters and digits, limit to 6 characters
                                                                const alphanumeric = value.replace(/[^A-Z0-9]/gi, "").slice(0, 6);

                                                                // Update state
                                                                updateAddressField(index, "postal_code", alphanumeric);

                                                                // Validation
                                                                if (!alphanumeric) {
                                                                    input.setCustomValidity("Postal code is required.");
                                                                } else if (alphanumeric.length < 6) {
                                                                    input.setCustomValidity("Postal code must be exactly 6 characters.");
                                                                } else {
                                                                    input.setCustomValidity("");
                                                                }

                                                                // Optional: trigger immediate validation feedback
                                                                input.reportValidity();
                                                            }}
                                                            InputProps={{
                                                                "data-field": "postal_code",
                                                                inputMode: "text", // Better for alphanumeric input on mobile
                                                                maxLength: 6,
                                                                // Optional: HTML5 pattern for additional browser validation
                                                                pattern: "[A-Za-z0-9]{6}"
                                                            }}
                                                        />
                                                    </Grid>

                                                    <Grid size={{ xs: 12, sm: 4, md: modalMaxWidth === 'lg' ? 3 : 4 }}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            label="Phone"
                                                            placeholder="(416) 555-1234"
                                                            required
                                                            value={formatPhoneForDisplay(addr.phone || "")}
                                                            inputProps={{
                                                                maxLength: 14,
                                                                inputMode: "numeric",
                                                                "data-field": "phone",
                                                            }}
                                                            onChange={(e) => {
                                                                const input = e.target;
                                                                const rawValue = input.value;
                                                                const cursorPos = input.selectionStart;

                                                                // Extract digits only, max 10
                                                                const digits = rawValue.replace(/\D/g, "").slice(0, 10);

                                                                // Only allow digits
                                                                if (!/^\d*$/.test(digits)) return;

                                                                // Update state
                                                                updateAddressField(index, "phone", digits);

                                                                // Format for display
                                                                const formatted = formatPhoneForDisplay(digits);

                                                                // -----------------------------
                                                                // Cursor mapping algorithm
                                                                // -----------------------------
                                                                const rawBeforeCursor = rawValue.slice(0, cursorPos).replace(/\D/g, "").length;
                                                                let newCursor = 0;
                                                                let count = 0;

                                                                for (let i = 0; i < formatted.length && count < rawBeforeCursor; i++) {
                                                                    if (/\d/.test(formatted[i])) count++;
                                                                    newCursor++;
                                                                }

                                                                // Set cursor in next tick
                                                                setTimeout(() => {
                                                                    input.setSelectionRange(newCursor, newCursor);
                                                                }, 0);

                                                                // -----------------------------
                                                                // Validation
                                                                // -----------------------------
                                                                if (!digits) {
                                                                    input.setCustomValidity("Phone number is required.");
                                                                } else if (digits?.length > 0 && digits?.length < 10) {
                                                                    input.setCustomValidity("Phone number must be 10 digits (e.g. 4165551234).");
                                                                } else {
                                                                    input.setCustomValidity("");
                                                                }
                                                            }}
                                                        />
                                                    </Grid>

                                                </Grid>

                                            </AccordionDetails>
                                        </Accordion>
                                    ))}

                                    <Divider sx={{ mb: "10px" }}><Typography variant="h6" sx={{ fontSize: "15px !important" }}>Documents</Typography></Divider>

                                    <FileUploader
                                        newFiles={newFiles}
                                        triggerValidation={triggerValidation}
                                        uploadedFiles={uploadedFiles}
                                        deletedRowFileIds={deletedRowFileIds}
                                        setDeletedRowFileIds={setDeletedRowFileIds}
                                        docTitles={docTitles}
                                        docTypes={docTypes}
                                        existingDocuments={formData["Documents"] || []}
                                        onFileChange={handleFileChange}
                                        onRemoveFile={removeFile}
                                        onTitleChange={(fileName, title) => setDocTitles(prev => ({ ...prev, [fileName]: title }))}
                                        onTypeChange={(fileName, type) => setDocTypes(prev => ({ ...prev, [fileName]: type }))}
                                    />

                                    {rowType === "Existing" && formData["Documents"]?.length > 0 && (
                                        <Box sx={{ mt: 2 }}>
                                            <Typography variant="subtitle2">Current Documents:</Typography>
                                            {formData["Documents"].map((doc, i) => (
                                                <Box key={i} sx={{ mt: 1 }}>
                                                    <a href={doc.file_path} target="_blank" rel="noopener noreferrer" style={{ color: '#1976d2' }}>
                                                        {doc.file_title || doc.file_path.split('/').pop()}
                                                    </a>
                                                </Box>
                                            ))}
                                        </Box>
                                    )}
                                </>
                            )}

                            <button ref={submitButtonRef} type="submit" style={{ display: 'none' }} />
                        </form>
                    </DialogContent>

                    <DialogActions sx={{ justifyContent: "center", gap: 2, position: "sticky", bottom: 0, bgcolor: "#fff", zIndex: 10 }} className='!py-[10px]'>
                        <Box className="w-full flex flex-col-reverse md:flex-row justify-center gap-2">

                            <Button onClick={() => submitButtonRef.current?.click()} disabled={!isDataChanged() || isLoading} variant="contained" size="small" className="btn_primary custom_btn">
                                {rowType === "Existing" ? 'Update' : actionType}
                            </Button>

                        </Box>
                    </DialogActions>
                </Box>
            </Box>
        </Dialog >
    );
};

export default memo(Form);