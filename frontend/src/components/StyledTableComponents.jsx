// src/components/table/StyledTableComponents.jsx
import { TableCell, tableCellClasses } from "@mui/material";
import { styled } from "@mui/material/styles";

// Helper to detect if a value looks numeric
export const isNumeric = (value) => {
    if (value === null || value === undefined || value === "") return false;
    // Handles numbers, strings that are pure numbers, and formatted numbers like "1,234.56"
    return !isNaN(value) && !isNaN(parseFloat(value));
};

// Dynamic width based on header text (you can tweak the formula)
export const getColumnWidth = (headerText = "") => {
    const base = 120;           // minimum width
    const perChar = 9;          // approx pixels per character
    const max = 400;            // optional upper cap
    const calculated = base + headerText.length * perChar;
    return Math.min(calculated, max);
};

// Styled Header Cell – width based on label
export const StyledHeaderCell = styled(TableCell)(({ theme, headertext }) => ({
    [`&.${tableCellClasses.head}`]: {
        fontWeight: 600,
        backgroundColor: theme.palette.grey[100],
        whiteSpace: "nowrap",
        width: getColumnWidth(headertext),
        minWidth: getColumnWidth(headertext),
        maxWidth: getColumnWidth(headertext),
    },
}));

// Styled Body Cell – alignment based on content type
export const StyledBodyCell = styled(TableCell)(({ theme }) => ({
    [`&.${tableCellClasses.body}`]: {
        // Default left align
        textAlign: "left",
        // Will be overridden dynamically via sx prop when we know the value
    },
}));