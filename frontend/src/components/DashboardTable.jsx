// src/components/DashboardTable.jsx
import React from "react";
import {
    Table,
    TableHead,
    TableBody,
    TableRow,
    TableCell,
    TableContainer,
    Paper,
    Typography,
    Box,
    CircularProgress,
    Tooltip,
} from "@mui/material";
import { format } from "date-fns";
import StatusBadge from "./StatusBadge";


const DashboardTable = ({ data = [], isLoading = false }) => {
    const formatCellContent = (key, value) => {
        if (key === "Priority")
            return
        <StatusBadge status={value} className='status_badge'>
            {value === 'Pending' ? 'Pending' : value}
        </StatusBadge>;
        if (key === "Created At" && value)
            return format(new Date(value), "dd MMM yyyy");
        if (key === "Estimate" && value)
            return `$${Number(value).toLocaleString()}`;
        return value ?? "—";
    };

    const needsTooltip = (key, value) =>
        key === "Priority" ||
        (typeof value === "string" && value.length > 15) ||
        key === "Building" ||
        key === "Component";

    const isNumeric = (value) =>
        typeof value === "number" ||
        (!isNaN(value) && value !== null && value !== "" && !isNaN(parseFloat(value)));

    if (isLoading) {
        return (
            <Paper elevation={3} sx={{ borderRadius: 2, p: 3, textAlign: "center" }}>
                <CircularProgress size={28} />
            </Paper>
        );
    }

    if (!data || data.length === 0) {
        return <p>No data available</p>;
    }


    return (
        <TableContainer sx={{ maxHeight: 460, marginTop: 1.5 }}>
            <Table
                stickyHeader
                size="small"
                sx={{
                    fontSize: "12px",
                    borderCollapse: "collapse",
                    "& td, & th": {
                        border: "1px solid #e0e0e0", // ✅ Add borders to all cells
                    },
                }}
            >
                <TableHead>
                    <TableRow>
                        {Object.keys(data[0]).map((key, idx, arr) => (
                            <TableCell
                                key={key}
                                sx={{
                                    bgcolor: "#3B73B9",
                                    textAlign: "center",
                                    color: "#ffffff",
                                    fontWeight: 600,
                                    fontSize: "12px",
                                    whiteSpace: "nowrap",
                                    padding: "2px 8px",
                                    height: "20px",
                                    borderRight:
                                        idx !== arr.length - 1
                                            ? "2px solid rgba(255,255,255,0.4)"
                                            : "none",
                                    borderBottom: "1px solid #d0d0d0", // ✅ Bottom border for header
                                }}
                            >
                                {key}
                            </TableCell>
                        ))}
                    </TableRow>
                </TableHead>

                <TableBody>
                    {data.map((row, i) => (
                        <TableRow
                            key={i}
                            hover
                            sx={{
                                height: "20px",
                                borderBottom: "1px solid #ddd", // ✅ Border between rows
                            }}
                        >
                            {Object.entries(row).map(([key, value], idx, arr) => {
                                const cellContent = formatCellContent(key, value);
                                const align = isNumeric(value) ? "right" : "left";

                                return (
                                    <TableCell
                                        key={key}
                                        align={align}
                                        sx={{
                                            py: 0.3,
                                            px: 1,
                                            fontSize: "12px",
                                            whiteSpace: "nowrap",
                                            overflow: "hidden",
                                            textOverflow: "ellipsis",
                                            maxWidth: "180px",
                                            height: "20px",
                                            borderRight:
                                                idx !== arr.length - 1
                                                    ? "1px solid #e0e0e0"
                                                    : "none", // ✅ Border between columns
                                        }}
                                    >
                                        {needsTooltip(key, value) ? (
                                            <Tooltip
                                                title={
                                                    typeof value === "string"
                                                        ? value
                                                        : String(value || "")
                                                }
                                                placement="top"
                                                arrow
                                                sx={{
                                                    "& .MuiTooltip-tooltip": {
                                                        maxWidth: "none",
                                                        bgcolor: "common.black",
                                                        fontSize: "11px",
                                                    },
                                                }}
                                            >
                                                <span>{cellContent}</span>
                                            </Tooltip>
                                        ) : (
                                            cellContent
                                        )}
                                    </TableCell>
                                );
                            })}
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableContainer>
    );
};

export default DashboardTable;
