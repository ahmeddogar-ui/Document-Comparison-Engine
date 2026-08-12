import { IconButton } from '@mui/material';
import React from 'react'
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useNavigate } from 'react-router-dom';

const BackPress = () => {
    // HOOKS
    const navigate = useNavigate();
    const handleBackPress = () => {
        navigate(-1);
    };
    return (
        <IconButton color="primary" sx={{ boxShadow: 3}} onClick={() => handleBackPress()} className="!bg-emerald-50">
            <ArrowBackIcon fontSize="small" sx={{ color: "#3B73B9" }} className="!h-[15px] !w-[15px]" />
        </IconButton>
    )
}

export default BackPress