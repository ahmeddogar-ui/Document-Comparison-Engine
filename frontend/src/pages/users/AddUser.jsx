/* eslint-disable no-unused-vars */
import { memo, useEffect, useRef, useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Backdrop,
  Box,
  Button,
  TextField,
  Grid,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';

import { roles } from '../../constants/roles.constant';
import { abortController } from '../../utils/abortController';
import useSessionExpire from '../../hooks/useSessionExpire';
import VirtualizedAutocomplete from '../../components/Autocomplete';
import Alert from '../../components/Alert';
import Loader from '../../components/Loader';
import useUser from '../../hooks/useUser';
import Logo from '../../assets/logo.png';
import axios from 'axios';

/* Strict Canadian/NANP phone validation */
const isValidCanadianPhone = (value) => {
  const digits = value.replace(/\D/g, '');
  if (digits?.length !== 10) return false;
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits); // Valid NPA-NXX-XXXX
};

const AddUserDialog = ({
  open = false,
  recordToEdit = null,
  isEditableRecordLoading = false,
  onClose = () => { },
  onSuccess = () => { },
  setToggleDisplayData = () => { }
}) => {
  const triggerSessionExpire = useSessionExpire();
  const currentUser = useUser();
  const isDeveloperRole = currentUser?.role === roles[2];
  const isAdminRole = currentUser?.role === roles[7];

  // Loading & UI states
  const [isLoading, setIsLoading] = useState(false);
  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');
  const [alertType, setAlertType] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Dropdown data
  const [rolesList, setRolesList] = useState([]);
  const [filteredRolesList, setFilteredRolesList] = useState([]);
  const [companiesList, setCompaniesList] = useState([]);
  const [filteredCompaniesList, setFilteredCompaniesList] = useState([]);
  const [addressesList, setAddressesList] = useState([]);
  const [propertiesList, setPropertiesList] = useState([]);

  const [loadingRoles, setLoadingRoles] = useState(false);
  const [loadingCompanies, setLoadingCompanies] = useState(false);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [loadingProperties, setLoadingProperties] = useState(false);

  // Form data
  const initialFormData = {
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    company: null,
    role: null,
    company_address: null,
    properties: [],
    password: '',
    confirmPassword: '',
  };

  const originalDataRef = useRef(initialFormData);
  const [formData, setFormData] = useState(initialFormData);
  const [rowType, setRowType] = useState("New");
  const submitButtonRef = useRef(null);

  useEffect(() => {
    setIsLoading(isEditableRecordLoading);
  }, [isEditableRecordLoading]);

  useEffect(() => {
    if (recordToEdit) {
      setFormData(recordToEdit);
      originalDataRef.current = recordToEdit;
      setRowType("Existing");
    }
  }, [recordToEdit]);


  // Filter roles based on current user
  useEffect(() => {
    if (isAdminRole) {
      const developerRole = rolesList.find(role => role.value === 'Developer');
      if (developerRole) {
        setFilteredRolesList([developerRole]);
        setFormData(prev => ({ ...prev, role: developerRole }));
      }
    } else if (isDeveloperRole) {
      const filtered = rolesList.filter(role => !['Admin'].includes(role.value));
      setFilteredRolesList(filtered);
    } else {
      setFilteredRolesList(rolesList);
    }
  }, [rolesList, isAdminRole, isDeveloperRole]);

  useEffect(() => {
    const filteredCompanies = companiesList.filter(
      company => company?.company_type === formData?.role?.value
    );
    setFilteredCompaniesList(filteredCompanies);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companiesList, formData?.role?.value]);

  // Fetch base dropdowns when dialog opens
  useEffect(() => {
    if (!open) return;

    const fetchBaseData = async () => {
      setLoadingRoles(true);
      setLoadingCompanies(true);
      if (isDeveloperRole) {
        setLoadingProperties(true);
      }

      try {
        const [rolesRes, compRes] = await Promise.all([
          axios.get('/api/RolesList', { signal: abortController.signal }),
          // Pass developer_id if user is a developer
          axios.get(
            currentUser?.developer_id
              ? `/api/CompaniesListForDeveloper/${currentUser.developer_id}`
              : '/api/CompaniesList',
            { signal: abortController.signal }
          ),
        ]);

        setRolesList(rolesRes.data || []);
        setCompaniesList(compRes.data || []);

        if (isDeveloperRole && currentUser?.developer_id) {
          const propRes = await axios.get(
            `/api/PropertiesListDeveloper/${currentUser.developer_id}`,
            { signal: abortController.signal }
          );
          setPropertiesList(propRes.data || []);
        } else {
          setPropertiesList([]);
        }
      } catch (err) {
        if (axios.isCancel(err)) {
          console.log('Request canceled:', err.message);
        } else {
          console.error('Error fetching base data:', err);
          setRolesList([]);
          setCompaniesList([]);
          setPropertiesList([]);
        }
      } finally {
        setLoadingRoles(false);
        setLoadingCompanies(false);
        if (isDeveloperRole) {
          setLoadingProperties(false);
        }
      }
    };

    fetchBaseData();
  }, [open]);

  // Fetch addresses when company changes
  useEffect(() => {
    if (!formData?.company?.id) {
      setAddressesList([]);
      setFormData(prev => ({ ...prev, company_address: null }));
      return;
    }

    const fetchAddresses = async () => {
      setLoadingAddresses(true);
      try {
        const res = await axios.get(`/api/GetCompanyAddresses/${formData?.company.id}`, {
          signal: abortController.signal,
        });
        setAddressesList(res.data?.company_addresses || []);
      } catch (err) {
        if (axios.isCancel(err)) return;
        handleApiError(err);
      } finally {
        setLoadingAddresses(false);
      }
    };

    fetchAddresses();
  }, [formData?.company?.id]);

  const handleApiError = (err) => {
    const status = err?.response?.status;
    setAlertMessage(
      status === 403
        ? 'Your session has expired. Please log in again.'
        : status === 401
          ? 'You are not authorized.'
          : status === 429
            ? 'Too many requests.'
            : 'Failed to load data.'
    );
    setAlertType('error');
    setShowAlert(true);
    if (status === 403) triggerSessionExpire();
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    const input = e.target;

    setFormData(prev => ({ ...prev, [name]: value }));

    if (name === 'first_name') {
      if (!value) {
        input.setCustomValidity('First name is required.');
      } else if (!/^[A-Za-z0-9_À-ÖØ-öø-ÿ.]+([ ._'’-]?[A-Za-z0-9_À-ÖØ-öø-ÿ.]+)*$/.test(value)) {
        input.setCustomValidity(
          'Invalid first name. Only letters, spaces, hyphens (-), and apostrophes (\') are allowed (e.g., Jean-Luc, O\'Connor, María-José).'
        );
      } else {
        input.setCustomValidity('');
      }
    }
    else if (name === 'last_name') {
      if (!value) {
        input.setCustomValidity('Last name is required.');
      } else if (!/^[A-Za-z0-9_À-ÖØ-öø-ÿ.]+([ ._'’-]?[A-Za-z0-9_À-ÖØ-öø-ÿ.]+)*$/.test(value)) {
        input.setCustomValidity(
          'Invalid last name. Only letters, spaces, hyphens (-), and apostrophes (\') are allowed (e.g., Smith-Jones, O\'Reilly, López García).'
        );
      } else {
        input.setCustomValidity('');
      }
    }
    // Email validation with helpful message
    else if (name === 'email') {
      if (!value) {
        input.setCustomValidity('Email address is required.');
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        input.setCustomValidity('Please enter a valid email address (e.g. user@example.com).');
      } else {
        input.setCustomValidity('');
      }
    }
    // Canadian/NANP phone with detailed guidance
    if (name === "phone") {
      const input = e.target;
      const rawValue = input.value;
      const cursorPos = input.selectionStart;

      // Extract only digits, max 10
      const digits = rawValue.replace(/\D/g, "").slice(0, 10);

      // Update state with raw digits only
      setFormData(prev => ({ ...prev, phone: digits }));

      // Format for display: (416) 555-1234
      const formatted = formatPhoneForDisplay(digits);

      // === Preserve cursor position ===
      const digitsBeforeCursor = rawValue.slice(0, cursorPos).replace(/\D/g, "").length;
      let newCursor = 0;
      let digitCount = 0;

      for (let i = 0; i < formatted.length && digitCount < digitsBeforeCursor; i++) {
        if (/\d/.test(formatted[i])) digitCount++;
        newCursor++;
      }

      setTimeout(() => {
        input.setSelectionRange(newCursor, newCursor);
      }, 0);

      // === YOUR EXACT VALIDATION LOGIC ===
      if (!digits) {
        input.setCustomValidity("Phone number is required.");
      } else if (digits?.length > 0 && digits?.length < 10) {
        input.setCustomValidity("Phone number must be 10 digits (e.g. 4165551234).");
      } else {
        input.setCustomValidity("");
      }

      // Show formatted value to user
      if (input.value !== formatted) {
        input.value = formatted;
      }

      return; // Stop further processing
    }

    // Strong password with clear requirements
    else if (name === 'password') {
      if (!value) {
        input.setCustomValidity('Password is required.');
      } else if (!/(?=.*[A-Z])(?=.*[a-z])(?=.*[0-9])(?=.*[!\"#$%&'()*+,-./:;<=>?@[\\\]^_`{|}~]).{8,}/.test(value)) {
        input.setCustomValidity(
          'Password must be at least 8 characters and include:\n• One uppercase letter (A–Z)\n• One lowercase letter (a–z)\n• One number (0–9)\n• One special character (!@#$%^&* etc.)'
        );
      } else {
        input.setCustomValidity('');
      }
    }
    // Confirm password match
    else if (name === 'confirmPassword') {
      if (!value) {
        input.setCustomValidity('Please confirm your password.');
      } else if (formData?.password !== value) {
        input.setCustomValidity('Passwords do not match. Please make sure both fields are identical.');
      } else {
        input.setCustomValidity('');
      }
    }
    else {
      input.setCustomValidity('');
    }
  };

  const handleSelectChange = (name, value) => {
    if (name === 'company') {
      setFormData(prev => ({
        ...prev,
        company: value,
        company_address: null,
      }));
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
  };

  const isFormValid = () => {
    let required = ['first_name', 'last_name', 'email', 'phone', 'role'];

    // If NOT Occupant → require company and company_address
    const isOccupant = formData?.role?.value === "Occupant";
    if (!isOccupant) {
      required.push('company');
    }

    // Base validations (always required)
    const baseValid = required.every(field => !!formData[field]);

    // Phone validation: exactly 10 digits after removing non-digits
    const phoneDigits = formData?.phone?.replace(/\D/g, '') || '';
    const phoneValid = phoneDigits.length === 10;

    // If this is an EXISTING user → skip ALL password checks
    if (rowType === "Existing") {
      return baseValid && phoneValid;
    }

    // For NEW users only: add password requirements
    const passwordFilled = !!formData?.password && !!formData?.confirmPassword;
    const passwordsMatch = formData?.password === formData?.confirmPassword;

    const passwordValid = /(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}/.test(
      formData?.password || ''
    );

    return (
      baseValid &&
      phoneValid &&
      passwordFilled &&
      passwordsMatch &&
      passwordValid
    );
  };


  const handleSubmit = async (e) => {
    e.preventDefault();
    const form = e.target;

    const validateNameField = (fieldName) => {
      const input = form[fieldName];
      const value = input.value.trim();

      if (!value) {
        input.setCustomValidity(`${fieldName === 'first_name' ? 'First' : 'Last'} name is required.`);
      } else if (!/^[A-Za-z0-9_À-ÖØ-öø-ÿ.]+([ ._'’-]?[A-Za-z0-9_À-ÖØ-öø-ÿ.]+)*$/.test(value)) {
        input.setCustomValidity(
          'Only letters, spaces, hyphens (-), and apostrophes (\') are allowed.'
        );
      } else {
        input.setCustomValidity('');
      }
    };

    validateNameField('first_name');
    validateNameField('last_name');

    if (rowType === "Existing" && formData?.password !== formData?.confirmPassword) {
      const confirmInput = form.querySelector('input[name="confirmPassword"]');
      if (confirmInput) {
        confirmInput.setCustomValidity('Passwords do not match. Please make sure both fields are identical.');
        confirmInput.reportValidity();
      }
      return;
    }


    // Trigger HTML5 validation
    if (!e.target.checkValidity()) {
      submitButtonRef.current?.form?.reportValidity();
      return;
    }

    if (!isFormValid()) {
      submitButtonRef.current?.form?.reportValidity();
      return;
    }

    setIsLoading(true);
    setShowAlert(false);
    const isOccupant = formData?.role?.value === "Occupant";

    let payload = {
      developer_id: currentUser?.developer_id || null,
      first_name: formData?.first_name?.trim() || '',
      last_name: formData?.last_name?.trim() || '',
      email: formData?.email?.toLowerCase().trim() || '',
      phone: formData?.phone?.replace(/\D/g, '') || '',
      role_id: formData?.role?.id || null,
      property_ids: formData?.properties?.map(p => p.id || p) || [],
    };

    if (rowType !== "Existing") {
      payload.password = formData?.password?.trim() || null;
    }

    if (!isOccupant) {
      payload.company_id = formData?.company?.id || null;
      payload.company_address_id = formData?.company_address?.id || null;
    }
    try {
      let res;

      if (rowType === "Existing") {
        // UPDATE existing user
        const userId = formData?.user_id;

        // IMPORTANT: password key is NOT included at all when updating
        res = await axios.put(`/api/UpdateUser/${userId}`, payload, {
          signal: abortController.signal,
        });
      } else {
        // CREATE new user (password is included here)
        res = await axios.post('/api/CreateUser', payload, {
          signal: abortController.signal,
        });
      }

      if (res.status === 200) {
        setAlertMessage('User created successfully!');
        setAlertType('success');
        setShowAlert(true);
        setTimeout(() => {
          onSuccess();
          handleClose();
          setToggleDisplayData(prev => !prev)
        }, 1500);

      } else {
        setAlertMessage(res?.data?.error);
        setAlertType('error');
        setShowAlert(true);
      }
    } catch (err) {
      if (axios.isCancel(err)) return;
      const status = err?.response?.status;
      setAlertMessage(
        status === 409
          ? 'A user with this email already exists.'
          : status === 403
            ? 'Session expired.'
            : err?.response?.data?.message || 'Failed to create user.'
      );
      setAlertType('error');
      setShowAlert(true);
      if (status === 403) triggerSessionExpire();
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setFormData(initialFormData);
    setShowAlert(false);
    setRowType("New")
    onClose();
  };

  const isDataChanged = () => JSON.stringify(formData) !== JSON.stringify(originalDataRef.current);


  const formatPhoneForDisplay = (value) => {
    const digits = value?.replace(/\D/g, '');
    if (!digits) return '';

    if (digits?.length <= 3) {
      return `(${digits}`;
    } else if (digits?.length <= 6) {
      return `(${digits?.slice(0, 3)}) ${digits?.slice(3)}`;
    } else {
      return `(${digits?.slice(0, 3)}) ${digits?.slice(3, 6)}-${digits?.slice(6, 10)}`;
    }
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="md" sx={{ '& .MuiDialog-paper': { borderRadius: '12px', overflow: 'hidden' } }}>


      <Box sx={{ display: 'flex', height: '100%', bgcolor: 'background.paper' }}>
        <Box sx={{ display: { xs: 'none', md: 'flex' }, flex: { md: '0 0 30%', lg: '0 0 25%' }, bgcolor: '#AAE0DD', alignItems: 'center', justifyContent: 'center', p: 4 }}>
          <img src={Logo} alt="Logo" style={{ width: '180px' }} />
        </Box>
        <form onSubmit={handleSubmit} noValidate>

          <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', minHeight: '300px' }}>
            <Backdrop open={isLoading} sx={{ color: '#fff', position: 'absolute', zIndex: 10 }}>
              <Loader />
            </Backdrop>

            <Alert show={showAlert} message={alertMessage} type={alertType} setShow={setShowAlert} />

            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 20, bgcolor: "#fff" }} className='!py-[5px]'>
              <h2 className="page_heading m-0">
                {rowType === 'Existing'
                  ? 'Update '
                  : 'Add '}
                {isAdminRole ? "Account" : "User"}</h2>
              <Grid
                container
                spacing={"10px"}
                justifyContent={"center"}
              >

                <IconButton onClick={handleClose}
                  sx={{
                    position: {
                      xs: "absolute",
                    },
                    top: {
                      xs: "5px",
                    },
                    right: {
                      xs: "5px",
                      sm: "15px",
                    },
                  }}

                >
                  <CloseIcon />
                </IconButton>
              </Grid>
            </DialogTitle>


            <DialogContent sx={{ p: '10px 20px', overflowY: 'auto' }}>
              <Grid container spacing={"10px"} sx={{ pt: 1 }}>

                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField name="first_name" label="First Name" fullWidth required value={formData?.first_name} onChange={handleInputChange} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField name="last_name" label="Last Name" fullWidth required value={formData?.last_name} onChange={handleInputChange} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField name="email" label="Email" type="email" fullWidth required value={formData?.email} onChange={handleInputChange} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    name="phone"
                    label="Phone Number"
                    placeholder="(416) 555-1234"
                    fullWidth
                    required
                    value={formatPhoneForDisplay(formData?.phone)}
                    onChange={handleInputChange}
                    inputProps={{
                      maxLength: 14,  // includes formatting characters
                      inputMode: "numeric",
                    }}
                  />
                </Grid>

                {/* Rest of your fields (unchanged) */}
                <Grid size={{ xs: 12, sm: 6 }}>
                  <VirtualizedAutocomplete
                    isLoading={loadingRoles}
                    isMultiple={false}
                    isObject={true}
                    isWritable={true}
                    isRequired={true}
                    filterOn="Select Role"
                    options={filteredRolesList}
                    selectedOptions={formData?.role}
                    handleSelectChange={(_, v) => handleSelectChange('role', v)}
                    getOptionLabel={opt => opt?.value || ''}
                  />
                </Grid>

                {formData?.role?.value !== 'Occupant' && (

                  <>
                    <Grid size={{ xs: 12, sm: 6 }}>
                      <VirtualizedAutocomplete
                        isLoading={loadingCompanies}
                        isMultiple={false}
                        isObject={true}
                        isWritable={formData?.role !== null}
                        isRequired={false}
                        filterOn="Select Company"
                        options={filteredCompaniesList}
                        selectedOptions={formData?.company}
                        handleSelectChange={(_, v) => handleSelectChange('company', v)}
                        getOptionLabel={opt => opt?.name || ''}
                      />
                    </Grid>

                    <Grid size={{ xs: 12, sm: 6 }}>
                      <VirtualizedAutocomplete
                        isLoading={loadingAddresses}
                        isMultiple={false}
                        isObject={true}
                        isWritable={formData?.company !== null}
                        // isRequired={true}
                        filterOn="Select Address"
                        options={addressesList}
                        selectedOptions={formData?.company_address}
                        handleSelectChange={(_, v) => handleSelectChange('company_address', v)}
                        getOptionLabel={opt => opt?.address || opt?.name || ''}
                      />
                    </Grid>
                  </>
                )
                }

                < Grid size={{ xs: 12, sm: 6 }}>
                  {formData?.role?.value === 'Occupant' && (
                    <VirtualizedAutocomplete
                      isLoading={loadingProperties}
                      isMultiple={true}
                      isObject={true}
                      isWritable={true}
                      isRequired={true}
                      filterOn="Select Units"
                      options={propertiesList}
                      selectedOptions={formData?.properties}
                      handleSelectChange={(_, v) => handleSelectChange('properties', v)}
                      getOptionLabel={opt => opt?.name || opt?.address || ''}
                    />
                  )}
                </Grid>

                {rowType === "New" && <>

                  <Grid size={{ xs: 12, sm: 6 }} sx={{ position: 'relative' }}>
                    <TextField
                      name="password"
                      label="Password"
                      type={showPassword ? 'text' : 'password'}
                      fullWidth required
                      value={formData?.password}
                      onChange={handleInputChange}
                      autoComplete="new-password"
                    />
                    <IconButton sx={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)' }} onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </Grid>

                  <Grid size={{ xs: 12, sm: 6 }} sx={{ position: 'relative' }}>
                    <TextField
                      name="confirmPassword"
                      label="Confirm Password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      fullWidth required
                      value={formData?.confirmPassword}
                      onChange={handleInputChange}
                      autoComplete="new-password"
                    />
                    <IconButton sx={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)' }} onClick={() => setShowConfirmPassword(!showConfirmPassword)}>
                      {showConfirmPassword ? <VisibilityOffIcon /> : <VisibilityIcon />}
                    </IconButton>
                  </Grid>

                </>
                }


              </Grid>

              <button ref={submitButtonRef} type="submit" style={{ display: 'none' }} />
            </DialogContent>

            <DialogActions sx={{ justifyContent: "center", gap: 2, position: "sticky", bottom: 0, bgcolor: "#fff", zIndex: 10 }} className='!py-[10px]'>
              <Box className="w-full flex flex-col-reverse md:flex-row justify-center gap-2">

                <Button
                  onClick={() => submitButtonRef.current?.click()}
                  variant="contained"
                  size="small"
                  disabled={isLoading || !isDataChanged()}
                  className="btn_primary custom_btn"
                >
                  {isLoading
                    ? rowType === 'Existing'
                      ? 'Updating...'
                      : 'Adding...'
                    : rowType === 'Existing'
                      ? 'Update User'
                      : 'Add User'}
                </Button>


              </Box>
            </DialogActions>

          </Box>
        </form>

      </Box>
    </Dialog >
  );
};

export default memo(AddUserDialog);