import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { roles } from '../../constants/roles.constant';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { abortController } from '../../utils/abortController';
import useUser from '../../hooks/useUser';
import withAuth from '../../lib/withAuth';
import useSessionExpire from '../../hooks/useSessionExpire';
import MaterialReactDataTable from '../../components/MaterialReactDataTable';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import Button from '@mui/material/Button';
import Backdrop from '@mui/material/Backdrop';
import Alert from '../../components/Alert';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import axios from 'axios';
import CloseIcon from '@mui/icons-material/Close';
import Loader from '../../components/Loader';
import { Grid, IconButton } from '@mui/material';
import AddUser from './AddUser';
import handleGlobalFilter from '../../components/handleGlobalFilter';

const UserManagement = ({ logOut = () => { } }) => {
    /* API VARIABLES */
    const [isLoading, setIsLoading] = useState(false);
    const [showAlert, setShowAlert] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState("");
    const { pathname } = useLocation();

    /* AUTHENTICATION VARIABLES */
    const currentUser = useUser();
    const isDeveloperRole = currentUser?.role === roles[2];
    const isAdminRole = currentUser?.role === roles[7];

    /* SESSION EXPIRY VARIABLES */
    const triggerSessionExpire = useSessionExpire();

    /* DATA VARIABLES */
    const [userData, setUserData] = useState({});
    const [selectedUser, setSelectedUser] = useState({});
    const [toggleDisplayData, setToggleDisplayData] = useState(false);
    const [openForm, setOpenForm] = useState(false);
    const tableRef = useRef();

    /* DATATABLE GLOBAL FILTER VARIABLES */
    const [globalFilterValue, setGlobalFilterValue] = useState("");

    /* FORM VARIABLES */
    const [formData, setFormData] = useState({});
    const formRef = useRef(null);
    const submitButtonRef = useRef(null);

    /* DATATABLE ROW VARIABLES */
    const [rowId, setRowId] = useState(null);
    const [rowStatus, setRowStatus] = useState(null);

    /* EDITABLE ROW VARIABLES */
    const [isEditableRecordLoading, setIsEditableRecordLoading] = useState(false);
    const [recordToEdit, setRecordToEdit] = useState(null);

    /* MODAL VARIABLES */
    const [showDisableModal, setShowDisableModal] = useState(false);

    /* PASSWORD VARIABLES */
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const confirmPasswordInputRef = useRef(null);

    /* MODAL VARIABLES */
    const [showResetPasswordModal, setShowResetPasswordModal] = useState(false);

    useEffect(() => {
        const fetchData = async () => {
            setIsLoading(true);
            setShowAlert(false);
            setAlertMessage("");
            setAlertType("");

            let apiUrl = "";

            apiUrl = isDeveloperRole ? `/api/GetUsersForDevelopers/${currentUser?.developer_id}` : "/api/GetUsers"


            await axios({
                method: "post",
                url: apiUrl,
                data: {
                    filter_value: globalFilterValue
                },
                signal: abortController.signal
            })
                .then((response) => {
                    setIsLoading(false);
                    const { status, data } = response;

                    if (status === 200) {
                        const userData = data?.user_data || {};
                        setUserData(userData);
                    }
                    else {
                        setAlertMessage("An error occurred while processing your request. Please try again later or contact the site administrator.");
                        setAlertType("error");
                        setShowAlert(true);
                    }
                })
                .catch((error) => {
                    console.log("Get Users Api: ", error);
                    setIsLoading(false);

                    if (axios.isCancel(error) || error.code === "ERR_CANCELED") {
                        return;
                    }

                    const status = error?.response?.status;

                    if (status === 403) {
                        triggerSessionExpire();
                    }
                    else {
                        setAlertMessage(
                            status === 401
                                ? "Unauthorized access. You do not have the required permissions to perform this action."
                                : status === 429
                                    ? "Request limit exceeded. Your account is temporarily disabled. Please contact the site administrator."
                                    : "An error occurred while processing your request. Please try again later or contact the site administrator."
                        );
                        setAlertType("error");
                        setShowAlert(true);

                        if ([429, 401].includes(status)) {
                            setTimeout(logOut, 3000);
                        }
                    }
                });
        }

        fetchData();

        /* eslint-disable-next-line react-hooks/exhaustive-deps */
    }, [toggleDisplayData]);

    const validatePassword = (password) => {
        const errors = [];

        if (!/[A-Z]/.test(password)) {
            errors.push("Password must contain at least one uppercase letter.");
        }

        if (!/[!"#$%&'()+,-./:;<=>?@[\]^_`{|}~]/.test(password)) {
            errors.push("Password must contain at least one special character.");
        }

        if (!/[0-9]/.test(password)) {
            errors.push("Password must contain at least one digit.");
        }

        if (!/[a-z]/.test(password)) {
            errors.push("Password must contain at least one lowercase letter.");
        }

        if (password.length < 8) {
            errors.push("Password must be at least 8 characters long.");
        }

        return {
            isValid: errors.length === 0,
            errors
        };
    }


    const handleToggleShowPassword = (passwordType) => {
        if (passwordType === "New Password") {
            setShowNewPassword(previousShowNewPassword => !previousShowNewPassword);
        }
        else if (passwordType === "Confirm Password") {
            setShowConfirmPassword(previousShowConfirmPassword => !previousShowConfirmPassword);
        }
    }

    const handlePasswordChange = (event) => {
        const { name, value } = event.target;
        const userData = { ...formData };

        if (typeof value !== "undefined") {
            if (name === "newPassword") {
                const { isValid, errors } = validatePassword(value);

                if (isValid) {
                    event.target.setCustomValidity("");

                    if (userData?.confirmPassword !== value) {
                        confirmPasswordInputRef?.current?.setCustomValidity("Password and confirm password values do not match!");
                    }
                    else {
                        confirmPasswordInputRef?.current?.setCustomValidity("");
                    }
                }
                else {
                    event.target.setCustomValidity(errors.join("\n"));
                }

                userData[name] = value;
            }
            else if (name === "confirmPassword") {
                if (userData?.newPassword !== value) {
                    event.target.setCustomValidity("Password and confirm password values do not match!");
                }
                else {
                    event.target.setCustomValidity("");
                }

                userData[name] = value;
            }
            else {
                userData[name] = value;
            }
        }

        setFormData(userData);
    }

    const handleResetPasswordWrapper = (rowData) => {
        setSelectedUser(rowData);
        setShowResetPasswordModal(true);
    }

    const handleResetPassword = async (event) => {
        event.preventDefault();

        setIsLoading(true);
        setShowAlert(false);
        setAlertMessage("");
        setAlertType("");

        const { id, Email: email } = selectedUser || {};

        await axios({
            method: "post",
            url: "/api/ResetPassword",
            data: {
                id: id,
                email: email,
                newPassword: formData?.newPassword
            },
            signal: abortController.signal
        })
            .then((response) => {
                setIsLoading(false);
                const { status, data } = response;

                if (status === 200) {
                    handleCloseModal();
                    setAlertMessage(data?.data);
                    setAlertType("success");
                    setShowAlert(true);
                }
                else {
                    setAlertMessage("An error occurred while processing your request. Please try again later or contact the site administrator.");
                    setAlertType("error");
                    setShowAlert(true);
                }
            })
            .catch((error) => {
                console.log("Reset Password Api: ", error);
                setIsLoading(false);

                if (axios.isCancel(error) || error.code === "ERR_CANCELED") {
                    return;
                }

                const status = error?.response?.status;

                if (status === 403) {
                    triggerSessionExpire();
                }
                else {
                    setAlertMessage(
                        status === 401
                            ? "Unauthorized access. You do not have the required permissions to perform this action."
                            : status === 429
                                ? "Request limit exceeded. Your account is temporarily disabled. Please contact the site administrator."
                                : "An error occurred while processing your request. Please try again later or contact the site administrator."
                    );
                    setAlertType("error");
                    setShowAlert(true);

                    if ([429, 401].includes(status)) {
                        setTimeout(logOut, 3000);
                    }
                }
            });
    }


    const handleRecordStatusChangeWrapper = (rowData) => {
        setRowId(rowData?.id);
        setRowStatus(rowData?.row_status);

        if (rowData?.row_status === 1) {
            setShowDisableModal(true);
        } else {
            handleRecordStatusChange(rowData?.id, rowData?.row_status);
        }
    };

    const handleRecordStatusChange = useCallback(
        async (id, status) => {
            setShowDisableModal(false);
            setIsLoading(true);
            setShowAlert(false);
            setAlertMessage("");
            setAlertType("");

            try {
                const response = await axios({
                    method: "put",
                    url: `/api/SetUserStatus/${id}`,  // Use the id parameter
                    data: {
                        status: status === 1 ? "inactive" : "active",  // Use the status parameter directly
                    },
                    signal: abortController.signal,
                });

                setIsLoading(false);
                const { status: responseStatus } = response;
                if (responseStatus === 200) {
                    setAlertMessage(response?.data?.message);
                    setAlertType("success");
                    setShowAlert(true);
                    setTimeout(() => {
                        setToggleDisplayData(prev => !prev);
                    }, 500);
                } else {
                    setAlertMessage("An error occurred while updating User status.");
                    setAlertType("error");
                    setShowAlert(true);
                }
            } catch (error) {
                console.error("Set User Status API: ", error);
                setIsLoading(false);

                if (axios.isCancel(error) || error.code === "ERR_CANCELED") return;

                setAlertMessage(error);
                setAlertType("error");
                setShowAlert(true);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [rowId, rowStatus]
    );

    const handleGetRecord = async (row) => {
        setOpenForm(true)
        setIsEditableRecordLoading(true);
        try {
            const response = await axios({
                method: "get",
                url: `/api/GetUser/${row?.id}`,
                signal: abortController.signal,
            });

            setIsEditableRecordLoading(false);
            const { status, data } = response;

            if (status === 200) {
                setRecordToEdit((prev) => ({
                    ...prev,
                    id: rowId,
                    ...data?.user,
                }));
            } else {
                setAlertMessage("An error occurred while fetching the User.");
                setAlertType("error");
                setShowAlert(true);
            }
        } catch (error) {
            console.error("Get User Record API: ", error);
            setIsEditableRecordLoading(false);

            if (axios.isCancel(error) || error.code === "ERR_CANCELED") return;
            setAlertMessage(error);
            setAlertType("error");
            setShowAlert(true);
        }
    };


    const handleCloseModal = () => {
        setShowResetPasswordModal(false);
    }

    const onClose = () => {
        setOpenForm(false)
    }

    return (
        <>
            <div className="content_container">
                <Alert
                    show={showAlert}
                    message={alertMessage}
                    type={alertType}
                    setShow={setShowAlert}
                />

                <Backdrop
                    sx={{ color: '#fff', position: "absolute", borderRadius: "inherit", zIndex: (theme) => theme.zIndex.drawer + 1 }}
                    open={isLoading}
                >
                    <Loader />
                </Backdrop>

                <div className="responsive_mobile">
                    <h2 className="page_heading m-0">
                        {isAdminRole ? "Account" : "User"} Management
                    </h2>
                    <div className="add-button">
                        <Button
                            variant="outlined"
                            size="small"
                            disabled={isLoading}
                            className="btn_primary custom_btn"
                            sx={{ backgroundColor: '#1976d2', '&:hover': { backgroundColor: '#115293' } }}
                            onClick={() => setOpenForm(!openForm)}
                        >
                            Add {isAdminRole ? "Account " : "User"}
                        </Button>
                    </div>
                </div>

                <Grid container spacing={1} justifyContent="center" alignItems="center">
                    <Grid size={{ xs: 12, sm: "auto" }} className="responsive_entity flex justify-center">
                        <LocalizationProvider dateAdapter={AdapterDayjs}>
                            <MaterialReactDataTable
                                ref={tableRef}
                                title="User Management"
                                isWritable={true}
                                isLoading={isLoading}
                                showActions={true}
                                showStatusToggle={true}
                                isEditable={true}
                                currentUserId={currentUser?.id}
                                globalFilterValue={globalFilterValue}
                                tableData={userData}
                                columnWidths={{
                                    "User Name": 155,
                                    "Email": 125,
                                    "Role": 120,
                                    "Status": 127,
                                    "Created At": 157,
                                    "Company": 147,
                                    "Phone": 127,
                                    "Address": 140,
                                }}
                                doesContainDropdowns={true}
                                // recordToEdit={recordToEdit}
                                setTriggerDataRefresh={setToggleDisplayData}
                                triggerDataRefresh={toggleDisplayData}
                                setIsLoading={setIsLoading}
                                setShowAlert={setShowAlert}
                                setAlertMessage={setAlertMessage}
                                setAlertType={setAlertType}
                                setGlobalFilterValue={setGlobalFilterValue}
                                handleGetRecord={handleGetRecord}
                                handleRecordStatusChange={handleRecordStatusChangeWrapper}
                                handleResetPassword={handleResetPasswordWrapper}

                                logOut={logOut}
                                handleGlobalFilter={(rowData) =>
                                    handleGlobalFilter({
                                        rowData,
                                        pathname,
                                        globalFilterValue,
                                        setIsLoading,
                                        setShowAlert,
                                        setAlertMessage,
                                        setAlertType,
                                        tableRef,
                                        triggerSessionExpire,
                                        logOut,
                                    })
                                }
                            />
                        </LocalizationProvider>
                    </Grid>
                </Grid>
                <Dialog show={showResetPasswordModal} onHide={handleCloseModal}>
                    <DialogTitle>
                        Reset Password for {selectedUser?.Name}
                    </DialogTitle>
                    <DialogContent dividers>
                        <form
                            ref={formRef}
                            autoComplete="off"
                            className="user-form"
                            onSubmit={handleResetPassword}
                        >
                            <div className="form-group">
                                <div className="password-container">
                                    <input
                                        type={showNewPassword ? "text" : "password"}
                                        id="newPassword"
                                        name="newPassword"
                                        className="form-control"
                                        placeholder="Enter New Password"
                                        onChange={handlePasswordChange}
                                        required
                                    />

                                    {showNewPassword ? (
                                        <VisibilityOffIcon
                                            className="show-hide-password"
                                            title="Hide Password"
                                            onClick={() => handleToggleShowPassword("New Password")}
                                        />
                                    ) : (
                                        <VisibilityIcon
                                            className="show-hide-password"
                                            title="Show Password"
                                            onClick={() => handleToggleShowPassword("New Password")}
                                        />
                                    )}
                                </div>
                            </div>

                            <div className="form-group">
                                <div className="password-container">
                                    <input
                                        ref={confirmPasswordInputRef}
                                        type={showConfirmPassword ? "text" : "password"}
                                        id="confirmPassword"
                                        name="confirmPassword"
                                        className="form-control"
                                        placeholder="Enter Confirm Password"
                                        onChange={handlePasswordChange}
                                        required
                                    />

                                    {showConfirmPassword ? (
                                        <VisibilityOffIcon
                                            className="show-hide-password"
                                            title="Hide Password"
                                            onClick={() => handleToggleShowPassword("Confirm Password")}
                                        />
                                    ) : (
                                        <VisibilityIcon
                                            className="show-hide-password"
                                            title="Show Password"
                                            onClick={() => handleToggleShowPassword("Confirm Password")}
                                        />
                                    )}
                                </div>
                            </div>

                            <button ref={submitButtonRef} type="submit" className="hidden" />
                        </form>
                    </DialogContent>
                    <DialogActions className="gap-2">
                        <Button variant="outlined" size="small" onClick={handleCloseModal}>
                            Cancel
                        </Button>
                        <Button variant="outlined" size="small" onClick={() => submitButtonRef?.current?.click()}>
                            Save
                        </Button>
                    </DialogActions>
                </Dialog>
            </div>
            <Grid container spacing={1} justifyContent="center" alignItems="center">
                <Grid size={{ xs: 'auto' }} className="responsive_entity flex justify-center">

                    <AddUser
                        open={openForm}
                        isEditableRecordLoading={isEditableRecordLoading}
                        recordToEdit={recordToEdit}
                        setOpenForm={setOpenForm}
                        onClose={onClose}
                        setToggleDisplayData={setToggleDisplayData}
                    />
                </Grid>
            </Grid>

            <Dialog open={showDisableModal} onClose={() => setShowDisableModal(false)} maxWidth="xs" fullWidth>
                <IconButton onClick={() => setShowDisableModal(false)} className='w-auto'
                    sx={{
                        position: {
                            xs: "absolute",
                        },
                        top: {
                            xs: "15px",
                        },
                        right: {
                            xs: "5px",
                            sm: "15px",
                        },
                    }}

                >
                    <CloseIcon />
                </IconButton>
                <DialogContent dividers>This company will be removed from active lists.</DialogContent>
                <DialogActions className="flex !justify-center w-full">
                    <Button
                        variant="contained"
                        size="small"
                        color="error"
                        className="custom_btn flex justify-center m-auto"
                        onClick={() => handleRecordStatusChange(rowId, rowStatus)}>Disable</Button>
                </DialogActions>
            </Dialog>

        </>
    );
}

const UserManagementWithAuth = withAuth(UserManagement)([roles[1], roles[2], roles[3], roles[7]]);
export default UserManagementWithAuth;