/* eslint-disable no-unused-vars */
import { useState, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import useUser from "../../hooks/useUser";
import useSessionExpire from "../../hooks/useSessionExpire";
import Backdrop from "@mui/material/Backdrop";
import Button from "@mui/material/Button";
import FormControl from "@mui/material/FormControl";
import InputLabel from "@mui/material/InputLabel";
import TextField from "@mui/material/TextField";
import Alert from "../../components/Alert";
import Loader from "../../components/Loader";
import withAuth from "../../lib/withAuth";
import { roles } from "../../constants/roles.constant";
import {
    Box,
    Grid,
    Typography,
    Input,
    CircularProgress,
    Checkbox,
    FormControlLabel,
} from "@mui/material";
import BackPress from "../../components/BackPress";
import { getPermissions } from "../../lib/accessControl";
import VirtualizedAutocomplete from "../../components/Autocomplete";
import axios from "axios";

const MatchingTool = ({ logOut = () => {} }) => {
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const currentUser = useUser();
    const { isWritable = false } = getPermissions(currentUser?.role, pathname);
    const triggerSessionExpire = useSessionExpire();

    // UI States
    const [isLoading, setIsLoading] = useState(false);
    const [showAlert, setShowAlert] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState("");

    // File states
    const [annexFile, setAnnexFile] = useState(null);
    const [entitlementFile, setEntitlementFile] = useState(null);
    const [masterFile, setMasterFile] = useState(null);

    // Config states
    const [ocrModel, setOcrModel] = useState("paddleocr");
    const [language, setLanguage] = useState({ id: "en", value: "English" });
    const [validationModel, setValidationModel] = useState("No");
    const [pageNumber, setPageNumber] = useState(""); // All pages if empty

    // NEW: Multi-page table detection
    const [isMultiTable, setIsMultiTable] = useState(false);
    const [tablePageNumbers, setTablePageNumbers] = useState(""); // e.g., "3,5-8,12"

    // Results & Logs
    const [statusLog, setStatusLog] = useState(["Awaiting file upload…"]);

    const fileInputRef = useRef({});
    const abortController = useRef(new AbortController());

    const languageOptions = [
        { id: "en", value: "English" },
        { id: "fr", value: "French" },
        { id: "de", value: "German" },
        { id: "es", value: "Spanish" },
        { id: "it", value: "Italian" },
    ];

    const addStatus = (msg) => {
        setStatusLog((prev) => [
            ...prev,
            `[${new Date().toLocaleTimeString()}] ${msg}`,
        ]);
    };

    const showAlertMsg = (msg, type = "error") => {
        setAlertMessage(msg);
        setAlertType(type);
        setShowAlert(true);
    };

    const handleFileChange = (e, type) => {
        const file = e.target.files[0];
        if (file) {
            if (type === "annex") setAnnexFile(file);
            if (type === "entitlement") setEntitlementFile(file);
            if (type === "master") setMasterFile(file);
            addStatus(`Uploaded: ${file.name}`);
        }
    };

    // REUSABLE: Build base config FormData (sent to ALL APIs)
    const buildBaseConfig = () => {
        const formData = new FormData();
        formData.append("ocrModel", ocrModel);
        formData.append("language", language.id);
        formData.append("validationModel", validationModel);
        formData.append("pageNumber", pageNumber); // "all" if empty

        // Multi-table config
        formData.append("multiTableDetection", isMultiTable);
        if (isMultiTable && tablePageNumbers.trim()) {
            formData.append("tablePageNumbers", tablePageNumbers.trim());
        }

        return formData;
    };

    // Step 1: Image Quality Check
    const runImageQualityCheck = async () => {
        if (!annexFile) return false;

        addStatus("Running Image Quality Check on Annex PDF...");
        const formData = buildBaseConfig();
        formData.append("annex", annexFile);

        try {
            const response = await axios({
                method: "post",
                url: "/api/matching/ImageQualityCheck",
                data: formData,
                signal: abortController.current.signal,
                withCredentials: true,
            });
            const { data } = response;
            addStatus(`Image Quality: ${data.message}`);
            showAlertMsg(data.message, "success");
            return true;
        } catch (error) {
            if (axios.isCancel(error)) return false;
            const msg = error?.response?.data?.message || error.message || "Image quality check failed";
            addStatus(`Image Quality Check failed: ${msg}`);
            showAlertMsg(msg, "error");
            handleApiError(error?.response?.status, logOut, triggerSessionExpire);
            return false;
        }
    };

    // Step 2: Data Quality Check
    const runDataQualityCheck = async () => {
        if (!entitlementFile || !masterFile) return false;

        addStatus("Running Data Quality Check...");
        const formData = buildBaseConfig();
        formData.append("entitlement", entitlementFile);
        formData.append("master", masterFile);

        try {
            const response = await axios({
                method: "post",
                url: "/api/matching/DataQualityCheck",
                data: formData,
                signal: abortController.current.signal,
                withCredentials: true,
            });
            const { data } = response;
            addStatus(`Data Quality: ${data.message}`);
            showAlertMsg(data.message, "success");
            return true;
        } catch (error) {
            if (axios.isCancel(error)) return false;
            const msg = error?.response?.data?.message || error.message || "Data quality check failed";
            addStatus(`Data Quality Check failed: ${msg}`);
            showAlertMsg(msg, "error");
            handleApiError(error?.response?.status, logOut, triggerSessionExpire);
            return false;
        }
    };

    // Step 3: Final Matching
    const runMatching = async () => {
        addStatus("Starting AI Matching Process...");
        const formData = buildBaseConfig();
        formData.append("annex", annexFile);
        formData.append("entitlement", entitlementFile);
        formData.append("master", masterFile);

        try {
            const response = await axios({
                method: "post",
                url: "/api/matching/RunMatching",
                data: formData,
                signal: abortController.current.signal,
                withCredentials: true,
            });

            const { data } = response;
            addStatus("Matching completed successfully!");

            navigate("/capture-changes", {
                state: {
                    matchingResponse: data,
                    uploadedFiles: {
                        annex: annexFile?.name,
                        entitlement: entitlementFile?.name,
                        master: masterFile?.name,
                    },
                    config: {
                        ocrModel,
                        language: language.value,
                        validationModel,
                        pageNumber: pageNumber || "All",
                        multiTableDetection: isMultiTable,
                        tablePageNumbers: isMultiTable ? tablePageNumbers : null,
                    },
                    timestamp: new Date().toISOString(),
                },
            });
        } catch (error) {
            if (axios.isCancel(error)) return;
            const msg = error?.response?.data?.message || error.message || "Matching failed";
            addStatus(`Matching failed: ${msg}`);
            showAlertMsg(msg, "error");
            handleApiError(error?.response?.status, logOut, triggerSessionExpire);
        } finally {
            setIsLoading(false);
        }
    };

    const handleApiError = (status, logOut, triggerSessionExpire) => {
        // ... your existing error handler
    };

    const handleRunMatching = async () => {
        if (!annexFile || !entitlementFile || !masterFile) {
            showAlertMsg("Please upload all three required files.", "error");
            return;
        }

        setIsLoading(true);
        setStatusLog(["Starting validation pipeline..."]);
        abortController.current = new AbortController();

        const imagedOk = await runImageQualityCheck();
        if (!imagedOk) { setIsLoading(false); return; }

        const dataOk = await runDataQualityCheck();
        if (!dataOk) { setIsLoading(false); return; }

        await runMatching();
    };

    return (
        <div className="content_container !gap-[0px]">
            <Alert show={showAlert} message={alertMessage} type={alertType} setShow={setShowAlert} />
            <div className="responsive_mobile">
                <Box className="flex items-center justify-center md:justify-start sm:w-auto md:w-[50%] gap-[10px]">
                    <BackPress />
                    <Typography fontWeight={600} className="!mb-[0px]">
                        GE HealthCare – Annex P Matching
                    </Typography>
                </Box>
            </div>

            <Grid container justifyContent="center" sx={{ mt: 2 }} className="w-full h-[calc(100vh-130px)] overflow-y-auto flex flex-col gap-[10px] p-[5px]">
                <Grid size={{ xs: 12, lg: 10 }}>
                    <Box textAlign="center" mb={4}>
                        <Typography variant="body2" className="!text-[12px]">
                            Upload Annex P, Entitlement, and Master data to run AI validation
                        </Typography>
                    </Box>

                    <Grid container spacing={1.5} mb={4}>
                        {/* File Upload Boxes */}
                        {[
                            { label: "Annex P PDF", type: "annex", accept: ".pdf" },
                            { label: "Workflow Entitlement (XLSX)", type: "entitlement", accept: ".xlsx,.csv" },
                            { label: "Master Data (XLSX)", type: "master", accept: ".xlsx,.csv" },
                        ].map((item) => (
                            <Grid size={{ xs: 12, sm: 4 }} key={item.type}>
                                <Box
                                    sx={{
                                        border: "2px dashed #cbd5e0",
                                        borderRadius: 2.5,
                                        p: 3,
                                        textAlign: "center",
                                        background: "#f9fafb",
                                        transition: "all 0.3s ease",
                                        cursor: "pointer",
                                        height: "100px",
                                        "&:hover": { borderColor: "#4299e1", background: "#ebf8ff" },
                                    }}
                                    onClick={() => fileInputRef.current[item.type]?.click()}
                                >
                                    <Typography fontWeight={600} mb={1}>{item.label}</Typography>
                                    <Typography variant="caption" color="text.secondary" className="!text-[12px]">
                                        {item.type === "annex" ? annexFile?.name || "No file chosen" :
                                         item.type === "entitlement" ? entitlementFile?.name || "No file chosen" :
                                         masterFile?.name || "No file chosen"}
                                    </Typography>
                                    <Input
                                        inputRef={(el) => (fileInputRef.current[item.type] = el)}
                                        type="file"
                                        accept={item.accept}
                                        sx={{ display: "none" }}
                                        onChange={(e) => handleFileChange(e, item.type)}
                                    />
                                </Box>
                            </Grid>
                        ))}

                        {/* Live Status Log */}
                        <Grid size={{ xs: 12, md: 8 }}>
                            <Box sx={{  background: "#f9fafb",  border: "1px solid #cbd5e0", borderRadius: 3, p: 2, fontFamily: "monospace", maxHeight: 300, overflowY: "auto", mb: 3 }}>
                                <Typography fontWeight={600} mb={1} className="flex items-center gap-[10px]">
                                    Live Status Log: {isLoading && <CircularProgress color="inherit" size={20} />}
                                </Typography>
                                {statusLog.map((log, i) => (
                                    <Typography key={i} variant="body2" color="text.secondary" component="div" className="!text-[12px]">
                                        {log}
                                    </Typography>
                                ))}
                            </Box>
                        </Grid>

                        {/* Config Panel */}
                        <Grid size={{ xs: 12, md: 4 }}>
                            <Grid container spacing={1.5}>
                                <Grid size={{ xs: 12 }}>
                                    <VirtualizedAutocomplete
                                        isLoading={false}
                                        isMultiple={false}
                                        isObject={false}
                                        isWritable={true}
                                        isRequired={true}
                                        filterOn="Select OCR Model"
                                        options={["paddleocr", "tesseract"]}
                                        selectedOptions={ocrModel}
                                        handleSelectChange={(_, v) => setOcrModel(v)}
                                        getOptionLabel={(opt) => opt}
                                    />
                                </Grid>

                                <Grid size={{ xs: 12 }}>
                                    <VirtualizedAutocomplete
                                        isLoading={false}
                                        isMultiple={false}
                                        isObject={true}
                                        isWritable={true}
                                        isRequired={true}
                                        filterOn="Select Language"
                                        options={languageOptions}
                                        selectedOptions={language}
                                        handleSelectChange={(_, v) => setLanguage(v)}
                                        getOptionLabel={(opt) => opt.value || ""}
                                    />
                                </Grid>

                                <Grid size={{ xs: 12 }}>
                                    <VirtualizedAutocomplete
                                        isLoading={false}
                                        isMultiple={false}
                                        isObject={false}
                                        isWritable={true}
                                        isRequired={true}
                                        filterOn="Select Modality Column Merge"
                                        options={["Yes", "No"]}
                                        selectedOptions={validationModel}
                                        handleSelectChange={(_, v) => setValidationModel(v)}
                                        getOptionLabel={(opt) => {
                                            const map = { mistral: "Mistral (Ollama)", llama2: "LLaMA-2", custom: "Custom" };
                                            return map[opt] || opt;
                                        }}
                                    />
                                </Grid>

                                <Grid size={{ xs: 12 }}>
                                    <TextField
                                        fullWidth
                                        label="Page Number (for main content)"
                                        type="text"
                                        value={pageNumber}
                                        onChange={(e) => setPageNumber(e.target.value)}
                                        placeholder="e.g., 5 or 3-10 (optional)"
                                    />
                                </Grid>

                                {/* NEW: Multi-page Table Detection */}
                                <Grid size={{ xs: 12 }}>
                                    <FormControlLabel
                                        control={
                                            <Checkbox
                                                checked={isMultiTable}
                                                onChange={(e) => setIsMultiTable(e.target.checked)}
                                                size="small"
                                            />
                                        }
                                        label={<Typography variant="body2" className="!text-[12px]">Multi-page Table Detection</Typography>}
                                    />
                                </Grid>

                                {isMultiTable && (
                                    <Grid size={{ xs: 12 }}>
                                        <TextField
                                            fullWidth
                                            label="Table Page Numbers"
                                            placeholder="e.g., 3, 5-8, 12"
                                            value={tablePageNumbers}
                                            onChange={(e) => setTablePageNumbers(e.target.value)}
                                            size="small"
                                        />
                                    </Grid>
                                )}
                            </Grid>
                        </Grid>
                    </Grid>
                </Grid>
            </Grid>

            <Box sx={{ mt: 3, textAlign: "center" }}>
                <Button
                    variant="contained"
                    size="small"
                    className="custom_btn btn_primary"
                    onClick={handleRunMatching}
                    disabled={isLoading || !annexFile || !entitlementFile || !masterFile}
                >
                    {isLoading ? "Processing..." : "Run Matching"}
                </Button>
            </Box>
        </div>
    );
};

const MatchingToolWithAuth = withAuth(MatchingTool)([roles[1], roles[2], roles[3], roles[5]]);
export default MatchingToolWithAuth;