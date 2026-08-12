import React, { useEffect, useState } from "react";
import {
    Box,
    Grid,
    Tabs,
    Tab,
    Alert,
    Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";

// Import your 4 read-only components
import MatchingReport from "./MatchingReport";                    // Your main "Capture Changes" logic
import MissingInSalesContract from "./MissingInSalesContract";
import MissingInMasterData from "./MissingInMasterData";

// Wrap with auth if needed (same roles as before)
import withAuth from "../../lib/withAuth";
import { roles } from "../../constants/roles.constant";
import MissingInWorkflowWithAuth from "./MissingInWorkFlow";
import { useLocation } from "react-router-dom";
import BackPress from "../../components/BackPress";

const CustomTabs = styled(Tabs)({
    "& .MuiTabs-flexContainer": {
        gap: "16px",
        justifyContent: "center",
    },
    "& .MuiTab-root": {
        minHeight: "36px",
        padding: "0 16px",
    },
    "& .MuiTabs-indicator": {
        display: "none",
    },
    "& .MuiTabs-scroller": {
        overflowX: "auto",
    },
    "@media (max-width: 900px)": {
        "& .MuiTabs-flexContainer": {
            gap: "12px",
        },
        "& .MuiTab-root": {
            fontSize: "13px",
            padding: "0 12px",
        },
    },
});

const CustomTab = styled((props) => <Tab disableRipple {...props} />)(() => ({
    textTransform: "none",
    fontSize: "12px",
    borderRadius: "4px",
    fontFamily: "inherit !important",
    background: "rgba(255, 255, 255, 0.5)",
    backdropFilter: "blur(10px)",
    border: "1px solid rgba(21, 101, 192, 0.2)",
    color: "#272D37",
    transition: "all 0.3s ease",
    minWidth: "180px",

    "&.Mui-selected": {
        background: "#3B73B9",
        color: "#ffffff !important",
        boxShadow: "0 4px 15px rgba(0, 164, 153, 0.3)",
    },
    "&.not(.Mui-selected):hover": {
        background: "rgba(0, 164, 153, 0.15)",
    },
}));

const CaptureChanges = () => {
    const [activeTab, setActiveTab] = useState(0);
    const location = useLocation();

    // Extract passed data safely
    const matchingData = location.state?.matchingResponse || null;
    const uploadedFiles = location.state?.uploadedFiles || {};
    const config = location.state?.config || {};

    // Optional: Show warning if no data (direct access)
    const hasData = !!matchingData;

    useEffect(() => {
        if (!hasData) {
            console.warn("No matching data found. User may have directly accessed this page.");
        }
    }, [hasData]);

    const tabs = [
        "Matching Report",
        "Missing in Workflow",
        "Missing in Sales Contract",
        "Missing in Master Data",
    ];

    return (
        <div className="content_container !bg-transparent">

            <Grid container spacing={2}>
                <Grid size={{ xs: 12 }}>
                    <Box
                        sx={{
                            display: "flex",
                            justifyContent: "center",
                            background: "linear-gradient(135deg, rgba(255,255,255,0.12), rgba(255,255,255,0.05))",
                            borderRadius: "12px",
                            backdropFilter: "blur(8px)",
                        }}
                    >
                        <CustomTabs
                            value={activeTab}
                            onChange={(e, newValue) => setActiveTab(newValue)}
                            variant="scrollable"
                            scrollButtons="auto"
                        >
                            {tabs.map((label, index) => (
                                <CustomTab key={index} label={label} />
                            ))}
                        </CustomTabs>
                    </Box>
                </Grid>
            </Grid>

            <Box>
                    <Box className="flex items-center justify-center md:justify-start sm:w-auto md:w-[50%] gap-[10px] mb-[10px]">
                        <BackPress />
                        <Typography fontWeight={600} className="!mb-[0px]">
                            {tabs[activeTab]}
                        </Typography>
                    </Box>
                {activeTab === 0 && <MatchingReport data={matchingData} config={config} files={uploadedFiles} />}
                {activeTab === 1 && <MissingInWorkflowWithAuth data={matchingData} />}
                {activeTab === 2 && <MissingInSalesContract data={matchingData} />}
                {activeTab === 3 && <MissingInMasterData data={matchingData} />}
            </Box>
        </div>
    );
};

const CaptureChangesWithAuth = withAuth(CaptureChanges)([
    roles[1],
    roles[2],
    roles[3],
    roles[5],
]);

export default CaptureChangesWithAuth;