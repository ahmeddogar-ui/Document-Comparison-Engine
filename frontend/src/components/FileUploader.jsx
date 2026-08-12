import React, { useRef } from "react";
import {
    Box,
    Typography,
    TextField,
    Grid,
    Paper,
    IconButton,
    Button,
    Tooltip,
    useTheme,
    useMediaQuery
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DeleteIcon from "@mui/icons-material/Delete";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import VirtualizedAutocomplete from "./Autocomplete";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_TOTAL_SIZE = 50 * 1024 * 1024;

const FileUploader = ({
    docTitles = [],
    docTypes = [],
    newFiles = [],
    uploadedFiles = [],
    deletedRowFileIds = [],
    onFileChange,
    onRemoveFile,
    onTitleChange,
    onTypeChange,
    setDeletedRowFileIds,
    isDocumentRequired = true,
    triggerValidation = false
}) => {

    const fileInputRef = useRef(null);
    const ALLOWED_EXTENSIONS = ["png", "jpg", "jpeg", "pdf", "doc", "docx", "xls", "xlsx"];

    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

    const hasDocuments =
        newFiles.length > 0 ||
        uploadedFiles.some(file => !deletedRowFileIds.includes(file.company_document_id));

    const isEmptyAndRequired = isDocumentRequired && !hasDocuments;

    const totalFileSize =
        newFiles.reduce((acc, f) => acc + (f.size || 0), 0) +
        uploadedFiles
            .filter(f => !deletedRowFileIds.includes(f.company_document_id))
            .reduce((acc, f) => acc + (f.size || 0), 0);


    let validationError = "";
    if (triggerValidation) {
        if (isEmptyAndRequired) validationError = "Please upload at least one document.";
        else if (newFiles.some(f => f.size > MAX_FILE_SIZE))
            validationError = "Each file must be smaller than 5 MB.";
        else if (totalFileSize > MAX_TOTAL_SIZE)
            validationError = "Total file size must not exceed 50 MB.";
    }

    /* ===================== DESKTOP ROW (UNCHANGED) ===================== */
    const renderFileRow = (file, index, isUploaded = false) => (
        <Grid key={index} container alignItems="center" spacing={"10px"}>
            <Grid size={{ xs: 3 }}>
                {!isUploaded ? (
                    <TextField
                        fullWidth
                        size="small"
                        label="Document Title"
                        value={docTitles[file.name] || ""}
                        onChange={(e) => onTitleChange(file.name, e.target.value)}
                    />
                ) : (
                    <Tooltip title={file.title || file.file_title || ""}>
                        <Typography noWrap fontSize={12}>
                            {file.title || file.file_title}
                        </Typography>
                    </Tooltip>
                )}
            </Grid>

            <Grid size={{ xs: 3 }}>
                {!isUploaded ? (
                    <VirtualizedAutocomplete
                        isMultiple={false}
                        isObject={false}
                        isWritable
                        label="Type"
                        options={["License", "Registration", "Certificate", "Other"]}
                        selectedOptions={docTypes[file.name]}
                        handleSelectChange={(_, v) => onTypeChange(file.name, v)}
                    />
                ) : (
                    <Typography fontSize={12}>{file.doc_type || file.type}</Typography>
                )}
            </Grid>

            <Grid size={{ xs: 5 }}>
                <Typography fontSize={12} noWrap>
                    {file.name || file.file_name}
                </Typography>
            </Grid>

            <Grid size={{ xs: 1 }}>
                {!isUploaded ? (
                    <IconButton size="small" color="error" onClick={() => onRemoveFile(file)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                ) : (
                    <IconButton
                        size="small"
                        color="error"
                        onClick={() =>
                            setDeletedRowFileIds(prev => [...prev, file.company_document_id])
                        }
                    >
                        <DeleteIcon fontSize="small" />
                    </IconButton>
                )}
            </Grid>
        </Grid>
    );

    /* ===================== MOBILE ROW (6 + 6 USING size PROP) ===================== */
    const renderMobileRow = (file, index, isUploaded = false) => (
        <Paper key={index} sx={{ p: 1.5, mb: 1 }}>
            <Grid container spacing={"10px"}>

                <Grid size={{ xs: 6, sm: 3 }}>
                    <Typography fontSize={12} fontWeight={600}>Document Title</Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 9 }}>
                    {!isUploaded ? (
                        <TextField
                            size="small"
                            fullWidth
                            value={docTitles[file.name] || ""}
                            onChange={(e) => onTitleChange(file.name, e.target.value)}
                        />
                    ) : (
                        <Typography fontSize={12}>{file.title || file.file_title}</Typography>
                    )}
                </Grid>

                <Grid size={{ xs: 6, sm: 3 }}>
                    <Typography fontSize={12} fontWeight={600}>Document Type</Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 9 }}>
                    {!isUploaded ? (
                        <VirtualizedAutocomplete
                            isMultiple={false}
                            isObject={false}
                            isWritable
                            options={["License", "Registration", "Certificate", "Other"]}
                            selectedOptions={docTypes[file.name]}
                            handleSelectChange={(_, v) => onTypeChange(file.name, v)}
                        />
                    ) : (
                        <Typography fontSize={12}>{file.doc_type || file.type}</Typography>
                    )}
                </Grid>

                <Grid size={{ xs: 6, sm: 3 }}>
                    <Typography fontSize={12} fontWeight={600}>File Name</Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 9 }}>
                    <Typography fontSize={12} noWrap>
                        {file.name || file.file_name}
                    </Typography>
                </Grid>

                <Grid size={{ xs: 6, sm: 3 }}>
                    <Typography fontSize={12} fontWeight={600}>Action</Typography>
                </Grid>
                <Grid size={{ xs: 6, sm: 9 }}>
                    {!isUploaded ? (
                        <IconButton size="small" color="error" onClick={() => onRemoveFile(file)}>
                            <CloseIcon fontSize="small" />
                        </IconButton>
                    ) : (
                        <IconButton
                            size="small"
                            color="error"
                            onClick={() =>
                                setDeletedRowFileIds(prev => [...prev, file.company_document_id])
                            }
                        >
                            <DeleteIcon fontSize="small" />
                        </IconButton>
                    )}
                </Grid>

            </Grid>
        </Paper>
    );

    return (
        <>
            <Box className="mb-[10px]">
                <Button
                    variant="outlined"
                    component="label"
                    startIcon={<UploadFileIcon />}
                    sx={{
                        textTransform: "none",
                        border: `2px dashed ${validationError && triggerValidation ? "#D2484F" : "#66B2A3"}`,
                        borderRadius: 2,
                        py: 3,
                        width: "100%",
                        height: "100px",
                        bgcolor: "#F5FFFE",
                        display: "flex",
                        flexDirection: "column",
                        color: "#2E8B7D",
                        "&:hover": { borderColor: validationError && triggerValidation ? "#D2484F" : "#66B2A3" },
                    }}
                >
                    <span>Click to Upload Documents{validationError && <span style={{ color: "red", marginLeft: 4 }}>*</span>}</span>
                    {validationError && triggerValidation && (
                        <Typography color="error" sx={{ fontSize: "12px", textAlign: "center", color: "#D2484F !important" }}>
                            {validationError}
                        </Typography>
                    )}
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        hidden
                        onChange={(e) => {
                            onFileChange(e);
                            if (fileInputRef.current && hasDocuments) fileInputRef.current.setCustomValidity("");
                        }}
                        accept={ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(",")}
                    />
                <Typography color="text.secondary" sx={{ textAlign: "center", fontSize: "10px" }}>
                    Supported: {ALLOWED_EXTENSIONS.join(", ").toUpperCase()} formats, each file up to 5MB, total size up to 50MB, maximum 10 files allowed
                </Typography>
                </Button>

            </Box>
            {(newFiles?.length + uploadedFiles?.length > 0) &&

                <>
                    {
                        !isMobile &&

                        <Paper
                            sx={{
                                bgcolor: "#3B73B9",
                                textAlign: "center",
                                color: "#ffffff",
                                fontWeight: 600,
                                fontSize: "12px",
                                whiteSpace: "nowrap",
                                padding: "2px 8px",
                                borderBottom: "1px solid #d0d0d0",
                            }}
                        >
                            <Grid container>
                                <Grid size={{ xs: 12, sm: 3 }}><Typography className="!text-[#ffffff] !text-[15px]">Document Title</Typography></Grid>
                                <Grid size={{ xs: 12, sm: 3 }}><Typography className="!text-[#ffffff] !text-[15px]">Document Type</Typography></Grid>
                                <Grid size={{ xs: 12, sm: 5 }}><Typography className="!text-[#ffffff] !text-[15px]">File Name</Typography></Grid>
                                <Grid size={{ xs: 12, sm: 1 }}><Typography className="!text-[#ffffff] !text-[15px]">Action</Typography></Grid>
                            </Grid>
                        </Paper>
                    }

                    {isMobile ? (
                        <>
                            {newFiles.map((f, i) => renderMobileRow(f, i, false))}
                            {uploadedFiles
                                .filter(f => !deletedRowFileIds.includes(f.company_document_id))
                                .map((f, i) => renderMobileRow(f, i, true))}
                        </>
                    ) : (
                        <Paper sx={{ p: 1 }} className="flex flex-col gap-[10px]">
                            {newFiles.map((f, i) => renderFileRow(f, i, false))}
                            {uploadedFiles
                                .filter(f => !deletedRowFileIds.includes(f.company_document_id))
                                .map((f, i) => renderFileRow(f, i, true))}
                        </Paper>
                    )}
                </>
            }
        </>
    );
};

export default FileUploader;
