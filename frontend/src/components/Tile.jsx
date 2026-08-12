import { Grid } from "@mui/material";
import React from "react";

// Tailwind helper classes for a professional green theme
const green = {
    tile: "bg-white border border-emerald-100",
};

export default function Tile({ label, value, sub }) {
    return (
        <Grid size={{ xs: 12, sm:6, md: 2.4 }}
            className={`rounded-2xl p-4 ${green.tile} shadow-sm h-[110px] flex flex-col items-start justify-between`}
        >
            <div className="text-sm text-[#3B73B9] font-medium">{label}</div>
            <div className="text-[20px] font-semibold text-[#272D37]">{value}</div>
            {sub && <div className="text-[12px] text-gray h-[30px]">{sub}</div>}
        </Grid>
    );
}