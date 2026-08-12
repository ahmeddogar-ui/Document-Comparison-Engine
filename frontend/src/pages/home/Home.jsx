import { useEffect, useState } from "react";
import {
    Grid,
    Typography,
    Card,
    CardContent,
    IconButton,
    Box,
    Backdrop,
} from "@mui/material";
import ImageIcon from "@mui/icons-material/Image";
import { useNavigate } from "react-router-dom";
import FavoriteIcon from "@mui/icons-material/Favorite";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import Alert from "../../components/Alert";
import Loader from "../../components/Loader";
import useSessionExpire from "../../hooks/useSessionExpire";
import axios from "axios";
import { abortController } from "../../utils/abortController";
import useUser from "../../hooks/useUser";
import withAuth from "../../lib/withAuth";
import { roles } from "../../constants/roles.constant";

const Home = ({ logOut = () => { } }) => {
    // HOOKS
    const navigate = useNavigate();

    /* AUTHENTICATION VARIABLES */
    const currentUser = useUser();

    // API STATE VARIABLES
    const [isLoading, setIsLoading] = useState(false);
    const [showAlert, setShowAlert] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState("");

    // SESSION EXPIRY HOOK
    const triggerSessionExpire = useSessionExpire();

    // DATA STATE VARIABLES
    const [claimRequestData, setClaimRequestData] = useState(null);
    const [propertiesData, setPropertiesData] = useState([]);

    const fetchData = async () => {
        setClaimRequestData([]);
        setIsLoading(true);
        setShowAlert(false);
        setAlertMessage("");
        setAlertType("");

        const payload = {
            selected_tab: "",
            filter_value: "",
            month: "",
            occupant_id: currentUser?.occupant_id,
        };

        await axios({
            method: "post",
            url: "/api/GetRequests",
            data: payload,
            signal: abortController.signal,
        })
            .then((response) => {
                setIsLoading(false);
                const { status, data } = response;
                if (status === 200) {
                    const responseData = data?.request_data?.rows[0] || {};
                    setClaimRequestData(responseData);
                } else {
                    setAlertMessage(
                        "An error occurred while processing your request. Please try again later or contact the site administrator."
                    );
                    setAlertType("error");
                    setShowAlert(true);
                }
            })
            .catch((error) => {
                console.log("Get Dashboard Data Api: ", error);
                setIsLoading(false);

                if (axios.isCancel(error) || error.code === "ERR_CANCELED") {
                    return;
                }

                const status = error?.response?.status;

                if (status === 403) {
                    triggerSessionExpire();
                } else {
                    setAlertMessage(
                        status === 401
                            ? "Unauthorized access. You do not have the required permissions to perform this action."
                            : status === 429
                                ? "Request limit exceeded. Your account is temporarily disabled. Please contact the site administrator."
                                : "An error occurred while processing your request. Please try again later or contact the site administrator."
                    );
                    setAlertType("error");
                    setShowAlert(true);

                    if ([429,401].includes(status)) {
                        setTimeout(logOut, 3000);
                    }
                }
            });
    };

    const fetchProperties = async () => {
        setIsLoading(true);
        setShowAlert(false);
        setAlertMessage("");
        setAlertType("");
        try {
            const response = await axios({
                method: "get",
                url: `/api/GetOccupantProperties/${currentUser?.occupant_id}`,
                signal: abortController.signal,
            });

            if (response.status === 200 || response.status === 201) {
                setPropertiesData(response.data?.property_data?.rows);
            } else {
                setAlertMessage(
                    "An error occurred while fetching properties. Please try again later or contact the site administrator."
                );
                setAlertType("error");
                setShowAlert(true);
            }
        } catch (error) {
            if (axios.isCancel(error) || error.code === "ERR_CANCELED") return; // Ignore cancellation errors

            const status = error?.response?.status;
            setAlertMessage(
                status === 403
                    ? "Session expired. Please log in again."
                    : status === 401
                        ? "Unauthorized access. You do not have the required permissions to perform this action."
                        : status === 429
                            ? "Request limit exceeded. Your account is temporarily disabled. Please contact the site administrator."
                            : "An error occurred while fetching properties. Please try again later or contact the site administrator."
            );
            setAlertType("error");
            setShowAlert(true);

            if (status === 403) {
                triggerSessionExpire();
            } else if ([429,401].includes(status)) {
                setTimeout(logOut, 3000);
            }
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        fetchProperties();
    }, []);

    const handleSeeAllRequests = () => {
        navigate("/requests");
    };
    const handleSeeAllProperties = () => {
        navigate("/properties");
    }

    return (
        <div className="content_container">
            {/* ALERT COMPONENT */}
            {showAlert && (
                <Box sx={{ width: "100%" }}>
                    <Alert
                        show={showAlert}
                        message={alertMessage}
                        type={alertType}
                        setShow={setShowAlert}
                    />
                </Box>
            )}

            {/* LOADING BACKDROP */}
            <Backdrop
                sx={{
                    color: "#fff",
                    position: "absolute",
                    borderRadius: "inherit",
                    zIndex: (theme) => theme.zIndex.drawer + 1,
                }}
                open={isLoading}
            >
                <Loader />
            </Backdrop>

            {/* WARRANTY CLAIM CARD (Show only if data exists) */}
            {claimRequestData && Object.keys(claimRequestData).length > 0 && (
                <>
                    <h2 className="page_heading m-2">Warranty Claim Requests</h2>
                    <Box className="flex items-center justify-between" mt={1} mb={0.2}>
                        <Typography
                            variant="body2"
                            sx={{
                                color: "#3D9BA1 !important",
                                cursor: "pointer",
                                fontWeight: 500,
                            }}
                            onClick={handleSeeAllRequests}
                        >
                            See all
                        </Typography>
                    </Box>

                    <Grid container>
                        <Grid size={{ xs: 12 }}>
                            <Card
                                sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    p: 1,
                                    borderRadius: 2,
                                    height: "100px",
                                    maxWidth: "100%",
                                    width: "100%",
                                    boxSizing: "border-box",
                                }}
                            >
                                <ImageIcon
                                    sx={{
                                        fontSize: 100,
                                        color: "grey.500",
                                    }}
                                />
                                <CardContent
                                    sx={{
                                        flex: 1,
                                        padding: "0 8px !important",
                                        maxWidth: "calc(100% - 100px)",
                                        boxSizing: "border-box",
                                    }}
                                    className="flex flex-col justify-center h-full gap-[10px]"
                                >
                                    <Typography
                                        variant="subtitle1"
                                        sx={{
                                            color: "#202226",
                                            fontSize: "16px",
                                            fontWeight: 600,
                                            whiteSpace: "nowrap",
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                        }}
                                        title={claimRequestData?.Description}
                                    >
                                        {claimRequestData?.Description}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "#838383",
                                            fontSize: "12px",
                                            fontWeight: 500,
                                            whiteSpace: "nowrap",
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                        }}
                                        title={claimRequestData?.["Submitted Date"] || ""}
                                    >
                                        {claimRequestData?.["Submitted Date"]}
                                    </Typography>
                                    <Typography
                                        variant="body2"
                                        sx={{
                                            color: "#FFB700 !important",
                                            fontWeight: 600,
                                        }}
                                    >
                                        {claimRequestData?.Status}
                                    </Typography>
                                </CardContent>
                            </Card>
                        </Grid>
                    </Grid>
                </>
            )}


            {/* MY PROPERTIES SECTION */}
            {propertiesData && Object.keys(propertiesData).length > 0 && (
                <Grid container>
                    <Box className="w-full flex items-center justify-between" mt={2}>
                        <h2 className="page_heading m-2">My Properties</h2>
                        <Typography
                            variant="body2"
                            sx={{
                                color: "#3D9BA1 !important",
                                cursor: "pointer",
                                fontWeight: 500,
                            }}
                            onClick={handleSeeAllProperties}
                        >
                            See all
                        </Typography>
                    </Box>

                    {/* PROPERTIES LIST */}
                    {propertiesData?.map((item, index) => (
                        <Grid size={{ xs: 12 }} key={index} mt={2}>
                            <Card
                                sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    p: 1,
                                    borderRadius: 2,
                                    height: "100px",
                                    maxWidth: "100%",
                                    width: "100%",
                                    boxSizing: "border-box",
                                }}
                            >
                                <ImageIcon
                                    sx={{
                                        fontSize: 100,
                                        color: "grey.500",
                                    }}
                                />
                                <CardContent
                                    sx={{
                                        flex: "0 0 auto",
                                        padding: "0 8px !important",
                                        maxWidth: "calc(100% - 100px)",// Fixed width to enforce overflow
                                        boxSizing: "border-box",
                                    }}
                                    className="flex flex-col h-full gap-[5px]"
                                >
                                    <Typography
                                        variant="subtitle1"
                                        noWrap
                                        sx={{
                                            display: "block",
                                            maxWidth: "100%", // take full width of parent (200px from CardContent)
                                            fontWeight: 600,
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                        }}
                                        title={item?.City || ""}
                                    >
                                        {item?.City}
                                    </Typography>

                                    <Typography
                                        variant="caption"
                                        noWrap
                                        sx={{
                                            display: "block",
                                            maxWidth: "100%", // ensures ellipsis within the 200px container
                                            color: "#838383",
                                            fontSize: "12px",
                                            fontWeight: 500,
                                            fontFamily: "Poppins",
                                            lineHeight: "16px",
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                        }}
                                        title={item?.Location || ""}
                                    >
                                        Requested on {item?.Location}
                                    </Typography>

                                </CardContent>
                                <IconButton>
                                    {index % 2 === 0 ? <FavoriteIcon color="error" /> : <FavoriteBorderIcon />}
                                </IconButton>
                            </Card>
                        </Grid>
                    ))}
                </Grid>
            )}
        </div>
    );
};

const HomeWithAuth = withAuth(Home)([roles[1], roles[2], roles[3]]);
export default HomeWithAuth;