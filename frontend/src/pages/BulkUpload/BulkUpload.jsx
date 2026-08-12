import { memo, useRef, useState } from "react";
import {
  Box,
  Button,
  Typography,
  Grid,
  Backdrop,
  IconButton,
  Card,
  CardContent,
} from "@mui/material";
import CloudUploadIcon from "@mui/icons-material/CloudUpload";
import CloseIcon from "@mui/icons-material/Close";
import axios from "axios";

import BackPress from "../../components/BackPress";
import VirtualizedAutocomplete from "../../components/Autocomplete";
import Alert from "../../components/Alert";
import Loader from "../../components/Loader";
import DashboardTable from "../../components/DashboardTable";  // ← Imported here
import useSessionExpire from "../../hooks/useSessionExpire";
import { abortController } from "../../utils/abortController";

/* ---------------- CONSTANTS ---------------- */
const ALLOWED_EXTENSIONS = [".xlsx", ".xls"];
const MAX_FILE_SIZE = 10 * 1024 * 1024;

const DATA_TYPES = [
  { id: "units", value: "Units" },
];

const BulkUploadInstallations = () => {
  const triggerSessionExpire = useSessionExpire();
  const fileInputRef = useRef(null);

  /* ---------------- STATES ---------------- */
  const [dataType, setDataType] = useState(null);
  const [file, setFile] = useState(null);
  const [fileName, setFileName] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState("info");

  const [validationErrors, setValidationErrors] = useState(null); // { missing_data_table, wrong_format_table }

  /* ---------------- FILE HANDLING ---------------- */
  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    const ext = selectedFile.name
      .slice(selectedFile.name.lastIndexOf("."))
      .toLowerCase();

    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setAlertMessage("Only Excel files (.xls, .xlsx) are allowed");
      setAlertType("error");
      setShowAlert(true);
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setAlertMessage("File size must be under 10MB");
      setAlertType("error");
      setShowAlert(true);
      return;
    }

    setFile(selectedFile);
    setFileName(selectedFile.name);
    setShowAlert(false);
    setValidationErrors(null); // Clear previous errors
  };

  const handleRemoveFile = () => {
    setFile(null);
    setFileName("");
    setValidationErrors(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  /* ---------------- UPLOAD ---------------- */
  const handleUpload = async () => {
    if (!dataType) {
      setAlertMessage("Please select upload type");
      setAlertType("warning");
      setShowAlert(true);
      return;
    }

    if (!file) {
      setAlertMessage("Please select a file to upload");
      setAlertType("warning");
      setShowAlert(true);
      return;
    }

    setIsLoading(true);
    setShowAlert(false);
    setValidationErrors(null);

    const formData = new FormData();
    formData.append("file", file);

    const uploadUrl = "/api/UploadUnitData";

    try {
      const res = await axios.post(uploadUrl, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        signal: abortController.signal,
      });

      const data = res.data;
      console.log("Upload Response Data:", res);
      if (res.status === 202) {
        setValidationErrors({
          missing: data.missing_data_table,
          wrongFormat: data.wrong_format_table
        });
        setAlertMessage(data.message || "Validation errors found in the uploaded file.");
        setAlertType("error");
        setShowAlert(true);
      } else if (data.status === "success" || data.status === "partial_success") {
        setValidationErrors(null);
        setAlertMessage(data.message || "Upload completed successfully!");
        setAlertType("success");
        setShowAlert(true);
        handleRemoveFile();
      } else {
        setAlertMessage(data.message || "Upload completed.");
        setAlertType("info");
        setShowAlert(true);
      }
    } catch (error) {
      if (axios.isCancel(error)) return;
      if (error.response?.status === 403) triggerSessionExpire();

      const errMsg = error.response?.data?.error || error.response?.data?.message || "Upload failed";
      setAlertMessage(errMsg);
      setAlertType("error");
      setShowAlert(true);

      // If backend returns validation tables even in error (fallback)
      if (error.response?.data?.missing_data_table || error.response?.data?.wrong_format_table) {
        setValidationErrors({
          missing: error.response.data.missing_data_table,
          wrongFormat: error.response.data.wrong_format_table
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  console.log("Validation Errors:", validationErrors);

  /* ---------------- UI ---------------- */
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

      {/* HEADER */}
      <div className="responsive_mobile">
        <Box className="flex items-center sm:w-auto md:w-[50%]">
          <BackPress />
          <h2 className="page_heading m-2">Bulk Upload</h2>
        </Box>

        <div className="add-button">
          <Button
            variant="outlined"
            className="btn_primary custom_btn"
            startIcon={<CloudUploadIcon />}
            onClick={handleUpload}
            disabled={!file || !dataType}
          >
            Upload
          </Button>
        </div>
      </div>

      {/* BODY */}
      <Box
        sx={{
          height: { xs: "calc(100vh - 140px)", md: "calc(100vh - 105px)" },
          overflowY: "auto",
        }}
        className="w-full flex flex-col gap-[15px] p-[5px]"
      >
        <Grid container spacing={"10px"} className={"pt-[10px]"}>

          {/* DATA TYPE */}
          <Grid size={{ xs: 12, sm: 6, md: 2 }} className="relative">
            <VirtualizedAutocomplete
              options={DATA_TYPES}
              isObject
              isWritable
              filterOn="Template Type"
              selectedOptions={dataType}
              handleSelectChange={(_, v) => setDataType(v)}
            />
          </Grid>

          {/* FILE UPLOAD */}
          <Grid size={{ xs: 12 }}>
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
                height: "77px",
              }}
            >
              <Button variant="outlined" component="label">
                Upload File
                <input
                  type="file"
                  hidden
                  ref={fileInputRef}
                  onChange={handleFileChange}
                />
              </Button>
              <Typography color="text.secondary" sx={{ mt: 0.5, fontSize: "10px", textAlign: "center" }}>
                Supported: {ALLOWED_EXTENSIONS.join(", ").toUpperCase()}, max size 10MB
              </Typography>
            </Box>
          </Grid>

          {/* FILE PREVIEW */}
          <Grid size={{ xs: 12, sm: 4 }} className="relative">
            {fileName && (
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  p: 1,
                  mb: 1,
                  bgcolor: "#E6F4F1",
                  borderRadius: "6px",
                }}
              >
                <Typography sx={{ fontSize: "12px" }}>
                  {fileName}
                </Typography>
                <IconButton onClick={handleRemoveFile}>
                  <CloseIcon sx={{ fontSize: 12, color: "red" }} />
                </IconButton>
              </Box>
            )}
          </Grid>
        </Grid>
        <Grid container spacing={"10px"} className={"pt-[10px]"}>

          {/* ==================== VALIDATION ERROR TABLES ==================== */}
          <Grid size={{ xs: 12, sm: 6 }} className="relative flex flex-col gap-4">

            {/* ===== Missing / Empty Data ===== */}
            {validationErrors?.missing?.rows?.length > 0 && (
              <Card sx={{ width: "100%" }} className="!rounded-lg shadow-md">
                <div className="text-center uppercase font-bold text-md text-red-600 mt-4">
                  Columns with Missing or Empty Data
                </div>

                <CardContent
                  className="flex flex-col"
                  sx={{ width: "100%", height: "300px", padding: "0 10px 10px 10px" }}
                >
                  <DashboardTable
                    data={validationErrors.missing.rows}
                    pageSize={10}
                    hideSearch={false}
                  />
                </CardContent>
              </Card>
            )}
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }} className="relative flex flex-col gap-4">
            {/* ===== Wrong Format ===== */}
            {validationErrors?.wrongFormat?.rows?.length > 0 && (
              <Card sx={{ width: "100%" }} className="!rounded-lg shadow-md">
                <div className="text-center uppercase font-bold text-md text-red-600">
                  Columns with Incorrect Data Type or Format
                </div>

                <CardContent
                  className="flex flex-col"
                  sx={{ width: "100%", height: "300px", padding: "0 10px 10px 10px" }}
                >
                  <DashboardTable
                    data={validationErrors.wrongFormat.rows}
                    pageSize={10}
                    hideSearch={false}
                  />
                </CardContent>
              </Card>
            )}

          </Grid>
        </Grid>


      </Box>
    </div>
  );
};

export default memo(BulkUploadInstallations);