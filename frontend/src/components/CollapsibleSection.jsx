// src/components/CollapsibleSection.jsx
import React, { useState, useEffect } from "react";
import {
    Box,
    Button,
    Collapse,
    Divider,
} from "@mui/material";
import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import UnfoldLessIcon from "@mui/icons-material/UnfoldLess";

const CollapsibleSection = ({
    children,
    defaultOpen = false, // 👈 collapsed by default
    collapseOnMobileOnly = true,
    showDivider = true,
    sx = {},
}) => {
    const [isMobile, setIsMobile] = useState(false);
    const [open, setOpen] = useState(defaultOpen);

    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 768px)");

        const handleResize = (e) => {
            setIsMobile(e.matches);
        };

        handleResize(mediaQuery);
        mediaQuery.addEventListener("change", handleResize);

        return () => mediaQuery.removeEventListener("change", handleResize);
    }, []);

    const shouldCollapse = collapseOnMobileOnly ? isMobile : true;
    const isOpen = open;

    const handleToggle = () => {
        setOpen((prev) => !prev);
    };

    return (
        <Box sx={{ width: "100%", ...sx }}>
            {/* Header */}
            <Box
                sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: "10px"
                }}
            >

                {shouldCollapse && (
                    <Button
                        size="small"
                        variant="outlined"
                        className="btn btn_outlined custom_btn !text-[12px]"
                        startIcon={isOpen ? <UnfoldLessIcon /> : <UnfoldMoreIcon />}
                        onClick={handleToggle}
                    >
                        Filters
                    </Button>
                )}
            </Box>

            {/* Content */}
            <Collapse in={isMobile ? isOpen : true} timeout="auto" unmountOnExit>
                <Box>{children}</Box>
            </Collapse>

        </Box>
    );
};

export default CollapsibleSection;
