import { memo, useEffect, useState } from "react";
import {
    Box,
    Button,
    Grid,
    Backdrop,
} from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import axios from "axios";
import CloseIcon from "@mui/icons-material/Close";
import BackPress from "../../components/BackPress";
import VirtualizedAutocomplete from "../../components/Autocomplete";
import Alert from "../../components/Alert";
import Loader from "../../components/Loader";
import useSessionExpire from "../../hooks/useSessionExpire";
import useUser from "../../hooks/useUser";
import { abortController } from "../../utils/abortController";

const DATA_TYPES = [
    // { id: "snag_list", value: "Snag List" },
    { id: "units", value: "Units" },
];

const Templates = () => {
    const triggerSessionExpire = useSessionExpire();
    const currentUser = useUser();

    /* ---------------- STATES ---------------- */
    const [dataType, setDataType] = useState(null);

    const [buildings, setBuildings] = useState([]);
    const [selectedBuilding, setSelectedBuilding] = useState(null);
    const [isBuildingsLoading, setIsBuildingsLoading] = useState(false);

    const [isLoading, setIsLoading] = useState(false);

    const [showAlert, setShowAlert] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState("info");

    /* ---------------- FETCH BUILDINGS (ONLY FOR UNITS) ---------------- */
    useEffect(() => {
        fetchBuildings();
        setBuildings([]);
    }, []);

    const fetchBuildings = async () => {
        setIsBuildingsLoading(true);
        try {
            const res = await axios.get(
                `/api/PropertyBuildingsListDeveloper/${currentUser?.developer_id}`,
                { signal: abortController.signal }
            );

            if (res.status === 200) {
                setBuildings(res.data || []);
            }
        } catch (error) {
            if (axios.isCancel(error)) return;
            if (error.response?.status === 403) triggerSessionExpire();

            setAlertMessage("Failed to load buildings");
            setAlertType("error");
            setShowAlert(true);
        } finally {
            setIsBuildingsLoading(false);
        }
    };

    /* ---------------- DOWNLOAD TEMPLATE ---------------- */
    const handleDownloadTemplate = async () => {
        if (!dataType) {
            setAlertMessage("Please select template type");
            setAlertType("warning");
            setShowAlert(true);
            return;
        }

        if (!selectedBuilding) {
            setAlertMessage("Please select a building first");
            setAlertType("warning");
            setShowAlert(true);
            return;
        }

        setIsLoading(true);
        setShowAlert(false);

        try {
            let downloadUrl = "";
            let fileName = "";

            if (dataType.id === "snag_list") {
                downloadUrl = `/api/GenerateSnagListTemplate/${selectedBuilding.id}`;
                fileName = `Snag_List_Template_${selectedBuilding.value}.xlsx`;
            } else {
                downloadUrl = `/api/GenerateInstallationTemplate/${selectedBuilding.id}`;
                fileName = `Installation_Template_${selectedBuilding.value}.xlsx`;
            }

            const res = await axios.get(downloadUrl, {
                responseType: "blob",
                signal: abortController.signal,
            });

            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement("a");
            link.href = url;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            link.remove();

            setAlertMessage("Template downloaded successfully");
            setAlertType("success");
            setShowAlert(true);
        } catch (error) {
            if (axios.isCancel(error)) return;
            if (error.response?.status === 403) triggerSessionExpire();

            setAlertMessage("Failed to download template");
            setAlertType("error");
            setShowAlert(true);
        } finally {
            setIsLoading(false);
        }
    };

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

            <div className="responsive_mobile">
                <Box className="flex items-center sm:w-auto md:w-[50%]">
                    <BackPress />
                    <h2 className="page_heading m-2">Templates</h2>
                </Box>

                <div className="add-button">
                    <Button
                        variant="outlined"
                        className="btn_primary custom_btn"
                        startIcon={<DownloadIcon />}
                        onClick={handleDownloadTemplate}
                        disabled={
                            !dataType ||
                            (dataType?.id === "units" && !selectedBuilding)
                        }
                    >
                        Download
                    </Button>
                </div>
            </div>

            <Box
                sx={{
                    height: { xs: "calc(100vh - 140px)", md: "calc(100vh - 105px)" },
                    overflowY: "auto",
                }}
                className="w-full flex flex-col gap-[15px] p-[5px]"
            >
                <Grid container spacing={"10px"} className={"pt-[10px]"}>

                    {/* TEMPLATE TYPE */}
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

                    {/* BUILDING – ONLY WHEN UNITS */}
                    <Grid size={{ xs: 12, sm: 6, md: 2 }} className="relative">

                        <VirtualizedAutocomplete
                            options={buildings}
                            isObject
                            isWritable
                            isLoading={isBuildingsLoading}
                            filterOn="Building"
                            selectedOptions={selectedBuilding}
                            handleSelectChange={(_, v) => setSelectedBuilding(v)}
                        />
                    </Grid>

                </Grid>

            </Box>
        </div>
    );
};

export default memo(Templates);
