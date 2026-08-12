/* eslint-disable no-unused-vars */
import { useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { getPermissions } from "../../lib/accessControl";
import { abortController } from "../../utils/abortController";
import useUser from "../../hooks/useUser";
import useSessionExpire from "../../hooks/useSessionExpire";
import Backdrop from "@mui/material/Backdrop";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Grid from "@mui/material/Grid";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import IconButton from "@mui/material/IconButton";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import CloseIcon from "@mui/icons-material/Close";
import Alert from "../../components/Alert";
import Loader from "../../components/Loader";
import MaterialReactDataTable from "../../components/MaterialReactDataTable";
import withAuth from "../../lib/withAuth";
import axios from "axios";
import { roles } from "../../constants/roles.constant";

const ALLOWED_EXTENSIONS = [".pdf"];
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB

const Refferece = ({ logOut = () => { } }) => {
    const fileInputRef = useRef(null);
    const tableRef = useRef();

    // AUTH & PERMISSIONS
    const currentUser = useUser();
    const { pathname } = useLocation();
    const { isWritable = false } = getPermissions(currentUser?.role, pathname);
    const triggerSessionExpire = useSessionExpire();

    // STATES
    const [isLoading, setIsLoading] = useState(false);
    const [showAlert, setShowAlert] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState("");

    const [file, setFile] = useState(null);
    const [fileName, setFileName] = useState("");

    // Table data from API
    const [tableData, setTableData] = useState({ rows: [], columns: [] });
    const [formColumns, setFormColumns] = useState([]);

    // FILE HANDLING
    const handleFileChange = (e) => {
        const selectedFile = e.target.files?.[0];
        if (!selectedFile) return;

        const ext = selectedFile.name.slice(selectedFile.name.lastIndexOf(".")).toLowerCase();

        if (!ALLOWED_EXTENSIONS.includes(ext)) {
            setAlertMessage("Only PDF files are allowed");
            setAlertType("error");
            setShowAlert(true);
            return;
        }

        if (selectedFile.size > MAX_FILE_SIZE) {
            setAlertMessage("File size must be under 20MB");
            setAlertType("error");
            setShowAlert(true);
            return;
        }

        setFile(selectedFile);
        setFileName(selectedFile.name);
        setShowAlert(false);
        setTableData({ rows: [], columns: [] });
        setFormColumns([]);
    };

    const handleRemoveFile = () => {
        setFile(null);
        setFileName("");
        setTableData({ rows: [], columns: [] });
        setFormColumns([]);
        if (fileInputRef.current) {
            fileInputRef.current.value = "";
        }
    };

    // UPLOAD & PROCESS PDF
    const handleUpload = async () => {
        if (!file) {
            setAlertMessage("Please select a PDF file to upload");
            setAlertType("warning");
            setShowAlert(true);
            return;
        }

        setIsLoading(true);
        setShowAlert(false);

        const formData = new FormData();
        formData.append("pdf_file", file); // Change key if backend expects different

        try {
            const res = await axios.post("/api/ProcessBosaPdf", formData, {
                headers: { "Content-Type": "multipart/form-data" },
                signal: abortController.signal,
            });

            if (res.status === 200) {
                const data = res.data || {};
                setTableData(data);
                setFormColumns(data?.columns?.filter((column) => !["id", "Developer"].includes(column)))

                setAlertMessage("PDF processed successfully!");
                setAlertType("success");
                setShowAlert(true);
            } else {
                setAlertMessage("Failed to process PDF.");
                setAlertType("error");
                setShowAlert(true);
            }
        } catch (error) {
            if (axios.isCancel(error)) return;

            if (error.response?.status === 403) {
                triggerSessionExpire();
            }

            const errMsg =
                error.response?.data?.message ||
                error.response?.data?.error ||
                "An error occurred while processing the PDF.";

            setAlertMessage(errMsg);
            setAlertType("error");
            setShowAlert(true);

            setTableData({ rows: [], columns: [] });
            setFormColumns([]);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="content_container">
            <Alert
                show={showAlert}
                message={alertMessage}
                type={alertType}
                setShow={setShowAlert}
            />

            <Backdrop
                sx={{ color: "#fff", position: "absolute", height: "100%", zIndex: 9999 }}
                open={isLoading}
            >
                <Loader />
            </Backdrop>

            {/* HEADER - Exactly like Bulk Upload & City */}
            <div className="responsive_mobile">
                <Box className="flex items-center sm:w-auto md:w-[50%]">
                    <h2 className="page_heading m-2">GE PDF Processor</h2>
                </Box>

                <div className="add-button">
                    <Button
                        variant="outlined"
                        className="btn_primary custom_btn"
                        startIcon={<CloudUploadIcon />}
                        onClick={handleUpload}
                        disabled={!file || isLoading}
                    >
                        Process PDF
                    </Button>
                </div>
            </div>

            {/* MAIN BODY */}
            <Box
                sx={{
                    height: { xs: "calc(100vh - 140px)", md: "calc(100vh - 105px)" },
                    overflowY: "auto",
                }}
                className="w-full flex flex-col gap-[15px] p-[5px]"
            >
                <Grid container spacing={"10px"} className={"pt-[10px]"} justifyContent={"center"}>

                    {/* UPLOAD BOX - Matching Bulk Upload style exactly */}
                    <Grid size={{ xs: 6 }}>
                        <Box
                            sx={{
                                border: "2px dashed #aaa",
                                borderRadius: "8px",
                                p: 2,
                                textAlign: "center",
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "center",
                                alignItems: "center",
                                height: "90px",
                                gap: "5px"
                            }}
                        >

                            {fileName ? (
                                <Box
                                    sx={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        p: 1,
                                        bgcolor: "#E6F4F1",
                                        borderRadius: "6px",
                                        width: "300px",
                                        height: "25px",
                                    }}
                                >
                                    <Typography sx={{ fontSize: "12px" }}>
                                        {fileName}
                                    </Typography>
                                    <IconButton onClick={handleRemoveFile}>
                                        <CloseIcon sx={{ fontSize: 12, color: "red" }} />
                                    </IconButton>
                                </Box>
                            ) :
                                <Button variant="outlined" component="label" sx={{ height: "25px", fontSize: "12px !important", color: "#3B73B9 !important", borderColor: "#3B73B9 !important", padding: "0 12px" }}>
                                    Upload File
                                    <input
                                        type="file"
                                        hidden
                                        accept=".pdf"
                                        ref={fileInputRef}
                                        onChange={handleFileChange}
                                    />
                                </Button>
                            }
                            <Typography color="text.secondary" sx={{ fontSize: "10px", textAlign: "center", margin: "0 !important" }}>
                                Supported: .PDF, max size 20MB
                            </Typography>
                        </Box>
                    </Grid>
                </Grid>

                {/* EXTRACTED TABLE - Full width like City page */}
                <Grid container spacing={"10px"}>
                    <Grid size={{ xs: 12 }} className="flex justify-center">
                        <MaterialReactDataTable
                            ref={tableRef}
                            title="Extracted Table Data"
                            isWritable={false}
                            pathname={pathname}
                            tableData={tableData}
                            formColumns={formColumns}
                            files={[]}
                            showActions={false}
                            showStatusToggle={false}
                            doesContainDropdowns={false}
                            dropdowns={{}}
                            booleanFields={[]}
                            requiredFields={[]}
                            isEditable={false}
                            globalFilterValue=""
                            setTriggerDataRefresh={() => { }}
                            setIsLoading={setIsLoading}
                            setShowAlert={setShowAlert}
                            setAlertMessage={setAlertMessage}
                            setAlertType={setAlertType}
                            logOut={logOut}
                        />
                    </Grid>
                </Grid>

            </Box>
        </div>
    );
};


export default Refferece;