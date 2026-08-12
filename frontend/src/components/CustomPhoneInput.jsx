import { TextField } from '@mui/material';
import { forwardRef } from 'react';

const CustomPhoneInput = (props, ref) => 
{
    return (
        <TextField
            {...props}
            inputRef = {ref}
            required
            fullWidth
            size = "small"
            label = "Contact Info (Mobile No.)"
            variant = "outlined"
            name = "phone"
        />
    );
}

export default forwardRef(CustomPhoneInput);