/* eslint-disable no-unused-vars */
import { useEffect, useState, useRef } from "react";
import { useLocation } from "react-router-dom";
import useUser from "../../hooks/useUser";
import useSessionExpire from "../../hooks/useSessionExpire";
import Backdrop from "@mui/material/Backdrop";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Alert from "../../components/Alert";
import Loader from "../../components/Loader";
import withAuth from "../../lib/withAuth";
import { roles } from "../../constants/roles.constant";
import {
    Box,
    Grid,
    IconButton,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    TextField,
    Typography,
    Tooltip,
    DialogContentText,
} from "@mui/material";
import ImageIcon from "@mui/icons-material/Image";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import DeleteIcon from "@mui/icons-material/Delete";
import { getPermissions } from "../../lib/accessControl";
import {
    DndContext,
    closestCenter,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
} from "@dnd-kit/core";
import {
    arrayMove,
    SortableContext,
    sortableKeyboardCoordinates,
    horizontalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import Lightbox from "yet-another-react-lightbox";
import "yet-another-react-lightbox/styles.css";
import axios from "axios";
import { abortController } from "../../utils/abortController";

const getImageSrc = (photoValue) => {
    if (!photoValue) return null;
    if (typeof photoValue === "string" && (photoValue.startsWith("http") || photoValue.startsWith("data:"))) {
        return photoValue;
    }
    if (typeof photoValue === "string" && photoValue.startsWith("/")) {
        return `${import.meta.env.VITE_API_BASE_URL || ""}${photoValue}`;
    }
    return null;
};

const formatHeader = (text) => {
    if (!text) return "";
    return text
        .toLowerCase()                          // make everything lowercase first
        .replace(/_/g, " ")                      // replace underscores with spaces
        .replace(/\b\w/g, (char) => char.toUpperCase()); // capitalize first letter of each word
};

const SortableHeaderCell = ({ id, children, isDraggable }) => {
    const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
        cursor: isDraggable ? "grab" : "default",
        whiteSpace: "nowrap",           // ← THIS IS KEY
        minWidth: "100px",              // ← prevents shrinking too much
        padding: "8px 4px",
        textTransform: "capitalize",
        // ← consistent padding
    };
    const formattedHeader = formatHeader(children);

    return (
        <TableCell
            ref={setNodeRef}
            style={style}
            {...(isDraggable ? { ...attributes, ...listeners } : {})}
            sx={{
                backgroundColor: "var(--customPrimary)",
                color: "#ffffff",
                fontWeight: 500,
                fontSize: "12px",
                textAlign: "center",
                border: 0,
                textTransform: "capitalize"
            }}
        >
            <Box display="flex" alignItems="center" justifyContent="center" gap={0.5}>
                {isDraggable && <DragIndicatorIcon fontSize="small" />}
                {formattedHeader}
            </Box>
        </TableCell>
    );
};
const MatchingReport = ({ logOut = () => { } }) => {
    const { pathname } = useLocation();
    const currentUser = useUser();
    const triggerSessionExpire = useSessionExpire();
    const { isWritable = false } = getPermissions(currentUser?.role, pathname);

    const [isLoading, setIsLoading] = useState(false);
    const [columns, setColumns] = useState([]);
    const [rows, setRows] = useState([]);
    const [openCustomize, setOpenCustomize] = useState(false);
    const [hasChanges, setHasChanges] = useState(false);
    const [showAlert, setShowAlert] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState("info");
    const [isSaving, setIsSaving] = useState(false);

    const [lightboxOpen, setLightboxOpen] = useState(false);
    const [lightboxSlides, setLightboxSlides] = useState([]);

    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [rowToDelete, setRowToDelete] = useState(null);

    const initialColumnsRef = useRef([]);
    const initialRowsRef = useRef([]);

    const showAlertMsg = (msg, type = "info") => {
        setAlertMessage(msg);
        setAlertType(type);
        setShowAlert(true);
    };

    const handleApiError = (status) => {
        if (status === 401) {
            triggerSessionExpire();
            logOut();
        }
    };

    const loadReportData = async () => {
        try {
            setIsLoading(true);
            const response = await axios({
                method: "get",
                url: "/api/matching/get_match_report",
                withCredentials: true,
                signal: abortController.signal,
            });

            const apiColumns = response.data?.columns || [];
            const apiRows = response.data?.rows || [];
            setIsLoading(false);
            if (!apiColumns.length || !apiRows.length) {
                setColumns([]);
                setRows([]);
                showAlertMsg("No data returned from server", "info");
                return;
            }

            setColumns(apiColumns);
            setRows(apiRows);
            initialColumnsRef.current = structuredClone(apiColumns);
            initialRowsRef.current = structuredClone(apiRows);
            showAlertMsg("Report loaded successfully", "success");
        } catch (error) {
            setIsLoading(false);
            if (axios.isCancel(error)) return;
            console.error("Failed to load report", error);
            setColumns([]);
            setRows([]);
            showAlertMsg("Failed to load report", "error");
            handleApiError(error?.response?.status);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadReportData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleDeleteClick = (row) => {
        setRowToDelete(row);
        setDeleteDialogOpen(true);
    };

    const confirmDelete = () => {
        setRows((prev) => prev.filter((r) => r.id !== rowToDelete.id));
        setDeleteDialogOpen(false);
        setRowToDelete(null);
        showAlertMsg("Row deleted", "info");
    };

    const openLightbox = (photoValue) => {
        const src = getImageSrc(photoValue);
        if (!src) return;
        setLightboxSlides([{ src }]);
        setLightboxOpen(true);
    };

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
    );

    const visibleColumns = columns.filter((c) => c.visible);
    const visibleColumnIds = visibleColumns.map((c) => c.id);

    useEffect(() => {
        const colsChanged = JSON.stringify(columns) !== JSON.stringify(initialColumnsRef.current);
        const rowsChanged = JSON.stringify(rows) !== JSON.stringify(initialRowsRef.current);
        setHasChanges(colsChanged || rowsChanged);
    }, [columns, rows]);

    const handleDragEnd = (event) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;
        setColumns((items) => {
            const oldIndex = items.findIndex((i) => i.id === active.id);
            const newIndex = items.findIndex((i) => i.id === over.id);
            return arrayMove(items, oldIndex, newIndex);
        });
    };

    const toggleColumn = (index) => {
        setColumns((prev) => {
            const updated = [...prev];
            updated[index].visible = !updated[index].visible;
            return updated;
        });
    };

    const handleCellChange = (rowIdx, colId, value) => {
        setRows((prev) => {
            const updated = [...prev];
            const colName = columns.find((c) => c.id === colId)?.name;
            if (colName) {
                updated[rowIdx] = { ...updated[rowIdx], [colName]: value };
            }
            return updated;
        });
    };

    const handleSave = async () => {
        try {
            setIsSaving(true);
            const columnPreferences = columns.map((c) => ({
                id: c.id,
                name: c.name,
                visible: !!c.visible,
            }));
            const updatedData = rows.map((row) => {
                const normalized = {};
                columns.forEach((col) => {
                    normalized[col.name] = row[col.name] ?? "";
                });
                normalized.id = row.id;
                return normalized;
            });

            await axios({
                method: "post",
                url: "/api/matching/SaveCaptureChanges",
                data: { columnPreferences, updatedData },
                withCredentials: true,
                signal: abortController.signal,
            });

            showAlertMsg("Changes saved successfully!", "success");
            setHasChanges(false);
            initialColumnsRef.current = structuredClone(columns);
            initialRowsRef.current = structuredClone(rows);
        } catch (err) {
            if (axios.isCancel(err)) return;
            showAlertMsg(err?.response?.data?.message || "Save failed", "error");
            handleApiError(err?.response?.status);
        } finally {
            setIsSaving(false);
        }
    };

    const getColumnWidth = (text = "") => Math.min(80 + text.length * 5, 1200);
    const isNumeric = (v) => v != null && !isNaN(v) && !isNaN(parseFloat(v));


    return (
        <div className="content_container !gap-[0px]">
            <Alert show={showAlert} message={alertMessage} type={alertType} setShow={setShowAlert} />
            <Backdrop open={isLoading} sx={{ color: "#fff", zIndex: 9999 }}>
                <Loader />
            </Backdrop>

            <Lightbox open={lightboxOpen} close={() => setLightboxOpen(false)} slides={lightboxSlides} />

            <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
                <DialogContent>
                    <DialogContentText>Are you sure you want to delete this row?</DialogContentText>
                </DialogContent>
                <DialogActions>
                    <Button
                        variant="outlined"
                        size="small"
                        color="info"
                        className="custom_btn"
                        onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
                    <Button
                        variant="contained"
                        size="small"
                        color="error"
                        className="custom_btn"
                        onClick={confirmDelete}
                    >
                        Delete
                    </Button>
                </DialogActions>
            </Dialog>

            <div className="responsive_mobile">
                {isWritable && (
                    <div className="add-button">
                        <Button variant="outlined" size="small" className="btn_primary custom_btn" onClick={() => setOpenCustomize(true)}>
                            Customize Columns
                        </Button>
                    </div>
                )}
            </div>

            <Grid container justifyContent="center">
                <Grid size={{ xs: 12 }} sx={{ height: "69vh" }}>
                    {!isLoading && rows.length === 0 ? (
                        <Box textAlign="center" py={8}>
                            <Typography>No data to display</Typography>
                        </Box>
                    ) : (
                        <Paper sx={{ mt: 2, height: "65vh", overflow: "hidden" }}>
                            <TableContainer sx={{ maxHeight: "100%", height: "100%" }}>
                                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                                    <Table stickyHeader size="small">
                                        <TableHead>
                                            <TableRow>
                                                <SortableContext items={visibleColumnIds} strategy={horizontalListSortingStrategy}>
                                                    {visibleColumns.map((col) => (
                                                        <SortableHeaderCell key={col.id} id={col.id} isDraggable={isWritable}>
                                                            {col.name}
                                                        </SortableHeaderCell>
                                                    ))}
                                                </SortableContext>
                                                {isWritable && (
                                                    <TableCell sx={{
                                                        backgroundColor: "var(--customPrimary)",
                                                        color: "#fff",
                                                        whiteSpace: "nowrap",           // ← THIS IS KEY
                                                        minWidth: "100px",              // ← prevents shrinking too much
                                                        padding: "8px 4px",
                                                        display: "flex",
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                        fontWeight: 500,
                                                        fontSize: "12px",
                                                        border: 0,
                                                        textTransform: "capitalize"
                                                    }}>
                                                        Delete
                                                    </TableCell>
                                                )}
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {rows.map((row, rowIdx) => (
                                                <TableRow
                                                    key={row.id}
                                                    hover
                                                    sx={{
                                                        height: 20,
                                                        "& td": {
                                                            height: 20,
                                                            lineHeight: "20px !important",
                                                            fontSize: "12px",
                                                        },
                                                        "&:nth-of-type(even)": { bgcolor: "#fafafa" },
                                                    }}
                                                >
                                                    {visibleColumns.map((col) => {
                                                        const value = row[col.name] || "";
                                                        const isPhotoColumn = col.name === "Photo";
                                                        const numeric = isNumeric(value);
                                                        const shouldWrap = String(value).length > (col.name.length + 12); // tweak threshold
                                                        return (
                                                            <TableCell
                                                                key={col.id}
                                                                sx={{
                                                                    padding: "0 5px !important",
                                                                    height: "auto",
                                                                    textAlign: "center",
                                                                    width: getColumnWidth(col.name),
                                                                    minWidth: getColumnWidth(col.name),
                                                                    overflow: "hidden",
                                                                    whiteSpace: "nowrap",
                                                                    textOverflow: "ellipsis",
                                                                    borderBottom: "1px solid #eee",
                                                                }}
                                                            >
                                                                {isPhotoColumn ? (
                                                                    value ? (
                                                                        <IconButton
                                                                            size="small"
                                                                            onClick={() => openLightbox(value)}
                                                                            sx={{
                                                                                p: 0.3,
                                                                                width: 28,
                                                                                height: 28,
                                                                                margin: "0 auto",
                                                                            }}
                                                                        >
                                                                            <img
                                                                                src={value}
                                                                                alt="Report"
                                                                                style={{
                                                                                    width: 24,
                                                                                    height: 24,
                                                                                    objectFit: "cover",
                                                                                    borderRadius: 3,
                                                                                    cursor: "pointer",
                                                                                }}
                                                                            />
                                                                        </IconButton>
                                                                    ) : (
                                                                        <ImageIcon sx={{ fontSize: 16, color: "#ccc" }} />
                                                                    )
                                                                ) : isWritable ? (
                                                                    <TextField
                                                                        fullWidth
                                                                        size="small"
                                                                        variant="standard"
                                                                        value={value}
                                                                        onChange={(e) => handleCellChange(rowIdx, col.id, e.target.value)}
                                                                        multiline={shouldWrap}
                                                                        maxRows={shouldWrap ? 5 : 1}
                                                                        InputProps={{
                                                                            disableUnderline: true,
                                                                            style: {
                                                                                fontSize: "12px",
                                                                                textAlign: numeric ? "right" : "left",
                                                                            },
                                                                        }}
                                                                        sx={{
                                                                            "& .MuiInputBase-root": {
                                                                                height: "auto",
                                                                                bgcolor: shouldWrap ? "rgba(0,0,0,0.02)" : "transparent",
                                                                                borderRadius: shouldWrap ? 1 : 0,
                                                                            },
                                                                            "& .MuiInputBase-input": {
                                                                                whiteSpace: "pre-wrap",
                                                                            },
                                                                        }}
                                                                    />
                                                                ) : (
                                                                    <Typography
                                                                        sx={{
                                                                            fontSize: "12px",
                                                                            textAlign: numeric ? "right" : "center",
                                                                            whiteSpace: shouldWrap ? "pre-wrap" : "nowrap",
                                                                            overflow: "hidden",
                                                                            textOverflow: shouldWrap ? "clip" : "ellipsis",
                                                                            wordBreak: shouldWrap ? "break-word" : "normal",
                                                                            py: shouldWrap ? 1 : 0.5,
                                                                        }}
                                                                    >
                                                                        {value || ""}
                                                                    </Typography>
                                                                )}
                                                            </TableCell>
                                                        );
                                                    })}
                                                    {isWritable && (
                                                        <TableCell
                                                            sx={{
                                                                py: 0,
                                                                px: 1,
                                                                textAlign: "center",
                                                                width: getColumnWidth('Delete'),
                                                                minWidth: getColumnWidth('Delete'),
                                                                maxWidth: getColumnWidth('Delete'),
                                                                overflow: "hidden",
                                                                whiteSpace: "nowrap",
                                                                textOverflow: "ellipsis",
                                                                borderBottom: "1px solid #eee",

                                                            }}
                                                        >
                                                            <IconButton size="small" color="error" onClick={() => handleDeleteClick(row)}>
                                                                <DeleteIcon fontSize="small" />
                                                            </IconButton>
                                                        </TableCell>
                                                    )}
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </DndContext>
                            </TableContainer>
                        </Paper>
                    )}
                </Grid>
            </Grid>

            <Box sx={{ mt: 3, textAlign: "center" }}>
                <Button
                    variant="contained"
                    className="custom_btn btn_primary"
                    onClick={handleSave}
                    disabled={isSaving || !hasChanges}
                >
                    {isSaving ? "Saving..." : "Save Changes"}
                </Button>
            </Box>

            <Dialog open={openCustomize} onClose={() => setOpenCustomize(false)} maxWidth="sm" fullWidth>
                <DialogTitle>Customize Columns</DialogTitle>
                <DialogContent>
                    {columns.map((col, idx) => (
                        <Box key={col.id} display="flex" alignItems="center" mb={1}>
                            <Checkbox checked={col.visible} onChange={() => toggleColumn(idx)} />
                            <Box flex={1}>{col.name}</Box>
                        </Box>
                    ))}
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setOpenCustomize(false)}>Close</Button>
                </DialogActions>
            </Dialog>
        </div>
    );
};

const MatchingReportWithAuth = withAuth(MatchingReport)([roles[1], roles[2], roles[3], roles[5]]);
export default MatchingReportWithAuth;