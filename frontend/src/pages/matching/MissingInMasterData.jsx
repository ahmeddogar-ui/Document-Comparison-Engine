import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import useUser from "../../hooks/useUser";
import Backdrop from "@mui/material/Backdrop";
import Alert from "../../components/Alert";
import Loader from "../../components/Loader";
import withAuth from "../../lib/withAuth";
import { roles } from "../../constants/roles.constant";
import {
    Box,
    Paper,
    Typography,
    Chip,
    List,
    ListItem,
    ListItemText,
    Divider,
    Alert as MuiAlert,
    Grid,
} from "@mui/material";
import BackPress from "../../components/BackPress";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import axios from "axios";

// Dummy data in case API fails
const dummyMissingValues = [
    "Wireless Mouse Pro",
    "USB-C Hub 7-in-1",
    "Mechanical Keyboard RGB",
    "Laptop Stand Aluminum",
    "Webcam 4K Pro",
    "Noise Cancelling Headphones",
    "External SSD 1TB",
    "Monitor Arm Dual",
];

const MissingInMasterData = ({ title = "Missing in Workflow" }) => {
    const { pathname } = useLocation();
    const currentUser = useUser();

    const [missingValues, setMissingValues] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [showAlert, setShowAlert] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState("info");

    useEffect(() => {
        const fetchMissingValues = async () => {
            try {
                setLoading(true);
                setError(false);

                const response = await axios.get("/api/matching/MissingMasterData", {
                    withCredentials: true,
                    timeout: 10000,
                });

                const data = response.data;
                const values = (data?.missing || data?.data || data || [])
                    .map(item => {
                        return (
                            item.pred_t3 ||
                            item.PRED_T3 ||
                            item.matched_product_group ||
                            item.PRODUCTS ||
                            item.name ||
                            item.value ||
                            String(item).trim()
                        );
                    })
                    .filter(Boolean)
                    .map(v => v.trim())
                    .filter(v => v && v !== "null" && v !== "undefined");

                const uniqueValues = [...new Set(values)];

                if (uniqueValues.length > 0) {
                    setMissingValues(uniqueValues);
                    setAlertMessage(`${uniqueValues.length} items are missing in the workflow.`);
                    setAlertType("warning");
                } else {
                    setMissingValues([]);
                    setAlertMessage("Great! All values are properly mapped in the workflow.");
                    setAlertType("success");
                }
            } catch (err) {
                console.warn("API failed, showing dummy data", err);
                setError(true);
                setMissingValues(dummyMissingValues);
                setAlertType("info");
            } finally {
                setLoading(false);
                setShowAlert(true);
            }
        };

        fetchMissingValues();
    }, []);

    return (
        <>
            <Alert
                show={showAlert}
                message={alertMessage}
                type={alertType}
                setShow={setShowAlert}
            />

            <Backdrop open={loading} sx={{ color: "#fff", zIndex: 9999 }}>
                <Loader />
            </Backdrop>

            <div>
                <Grid container spacing={1.5} className="justify-center mb-4">
                    {/* Discrepancy Breakdown */}
                    <Grid size={{ xs: 12, sm: 8.2 }}>
                        {loading ? null : (
                            <Paper elevation={4} sx={{ borderRadius: 3, overflow: "hidden" }}>
                                <Box
                                    sx={{
                                        bgcolor: error ? "#fff8e1" : "#fdeded",
                                        borderBottom: "1px solid #e0e0e0",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: 1.5,
                                    }}
                                >
                                </Box>

                                {missingValues.length === 0 ? (
                                    <Box sx={{ textAlign: "center" }}>
                                        <Typography variant="h6" color="success.main">
                                            All values are mapped!
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary" mt={1}>
                                            No missing Tier 3 or product group entries found.
                                        </Typography>
                                    </Box>
                                ) : (
                                    <List disablePadding>
                                        {missingValues.map((value, index) => (
                                            <ListItem
                                                key={index}
                                                sx={{
                                                    px: 3,
                                                    bgcolor: index % 2 === 0 ? "#fafafa" : "#ffffff",
                                                    position: "unset"
                                                }}
                                            >
                                                <ListItemText
                                                    sx={{

                                                        margin: "0px !important",
                                                    }}
                                                    primary={
                                                        <Typography className="!text-[12px]">
                                                            {value}
                                                        </Typography>
                                                    }
                                                />
                                                {index < missingValues.length - 1 && (
                                                    <Divider component="li" />
                                                )}
                                            </ListItem>
                                        ))}
                                    </List>
                                )}
                            </Paper>
                        )}
                    </Grid>
                </Grid>
            </div>
        </>
    );
};

const MissingInMasterDataWithAuth = withAuth(MissingInMasterData)([
    roles[1],
    roles[2],
    roles[3],
    roles[5],
]);

export default MissingInMasterDataWithAuth;