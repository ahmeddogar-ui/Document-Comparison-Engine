import React, { useRef, useState } from "react";
import {
    Card,
    CardContent,
    Grid,
    Modal,
    Box,
    ButtonGroup,
    Button,
    Typography,
} from "@mui/material";
import { Document, Page, pdfjs } from 'react-pdf';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import Backdrop from '@mui/material/Backdrop';
import CircularProgress from '@mui/material/CircularProgress';
import VirtualizedAutocomplete from "../components/Autocomplete";
import MaterialReactDataTable from "../components/MaterialReactDataTable";
import image1 from "../assets/image1.jpeg";
import image2 from "../assets/image2.jpeg";
import image3 from "../assets/image3.jpeg";
import { TransformWrapper, TransformComponent } from "react-zoom-pan-pinch";

export default function ReconciliationEngine() {
    const [selectedFile, setSelectedFile] = useState(null);
    const [openModal, setOpenModal] = useState(false);
    const [step, setStep] = useState(0);
    const [PartNumbersData, setPartNumbersData] = useState({});
    const [matchedData, setMatchedData] = useState({});
    const [unmatchedData, setUnmatchedData] = useState({});
    const [image, setImage] = useState(image3);
    const [numPages, setNumPages] = useState(null);
    const isFiltersLoading = false;
    const isFilterable = !!selectedFile;
    const [isLoading, setIsLoading] = useState(false);
    const [showAlert, setShowAlert] = useState(false);
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState("");
    const tableRefPartNumbers = useRef();
    const tableRefMatched = useRef();
    const tableRefUnmatched = useRef();
    const [globalFilterValue, setGlobalFilterValue] = useState("");

    // Static PDF path in public/assets (served at /assets/annotated_table_p1_t0.pdf)
    const pdfSrc = '/assets/annotated_table_p1_t0.pdf';

    const handleSelectFile = (newValue) => {
        setSelectedFile(newValue);
    };

    const handleGlobalFilter = () => {
        // No-op since static and no filtering needed
    };

    const handleFilter = () => {
        if (!selectedFile) return;
        setOpenModal(true);
        setStep(1);
        setTimeout(() => setStep(2), 3000);
        setTimeout(() => setStep(3), 6000);
        setTimeout(() => setStep(4), 9000);
        setTimeout(() => setStep(5), 12000);
        setTimeout(() => {
            setOpenModal(false);
            setStep(0);
            // Statically set data based on selected file
            let matched, unmatched, partNumbers, imageSrc;
            if (selectedFile === "MYNT_PCS-EZ-07-2025_signed (003)_OP-760950.pdf") {
                imageSrc = image2;
                partNumbers = {
                    columns: [
                        "isMatched",
                        "Part Number",
                        "Reason"
                    ],
                    rows: [
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "Lullaby Warmer",
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2091100-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2041599-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2037672-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2107216-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2041342-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2041600-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2041616-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2041620-001"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "EMEA MIC POS"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "SVC-MIC-ONESUPPORT"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "SVC-MIC-STD-1"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "Lullaby Resus Plus & Prime"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2077793-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2070100-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2075002-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2071547-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2070349-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2109060-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2109061-001"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "Gas Hoses for MIC"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "1505-3869-000"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "1505-3870-000"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "MIC Microenvironments Accessory Bundle"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "6600-0670-800"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "MIC POS Enterprise"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "SVC-MIC-ENTERPRISE-CMPM"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "MIC Accessories"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "2043935-001"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "2045964-001"
                        }
                    ],
                    filtered_rows: [
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "Lullaby Warmer"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2091100-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2041599-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2037672-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2107216-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2041342-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2041600-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2041616-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2041620-001"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "EMEA MIC POS"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "SVC-MIC-ONESUPPORT"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "SVC-MIC-STD-1"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "Lullaby Resus Plus & Prime"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2077793-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2070100-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2075002-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2071547-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2070349-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2109060-001"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "2109061-001"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "Gas Hoses for MIC"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "1505-3869-000"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "1505-3870-000"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "MIC Microenvironments Accessory Bundle"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "6600-0670-800"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "MIC POS Enterprise"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "SVC-MIC-ENTERPRISE-CMPM"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "MIC Accessories"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "2043935-001"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "2045964-001"
                        }
                    ],
                    data_types: {
                        "isMatched": "object",
                        "Part Number": "object",
                        "Reason": "object",
                    },
                    max_column_lengths: {
                        "isMatched": 9,
                        "Reason": 10,
                        "Part Number": 38
                    }
                },
                    matched = {
                        columns: [
                            "Cat Number",
                            "Part Number"
                        ],
                        rows: [
                            {
                                "Cat Number": "2091100-001",
                                "Part Number": "2091100-001"
                            },
                            {
                                "Cat Number": "2041599-001",
                                "Part Number": "2041599-001"
                            },
                            {
                                "Cat Number": "2037672-001",
                                "Part Number": "2037672-001"
                            },
                            {
                                "Cat Number": "2107216-001",
                                "Part Number": "2107216-001"
                            },
                            {
                                "Cat Number": "2041342-001",
                                "Part Number": "2041342-001"
                            },
                            {
                                "Cat Number": "2041600-001",
                                "Part Number": "2041600-001"
                            },
                            {
                                "Cat Number": "2041616-001",
                                "Part Number": "2041616-001"
                            },
                            {
                                "Cat Number": "2041620-001",
                                "Part Number": "2041620-001"
                            },
                            {
                                "Cat Number": "2077793-001",
                                "Part Number": "2077793-001"
                            },
                            {
                                "Cat Number": "2070100-001",
                                "Part Number": "2070100-001"
                            },
                            {
                                "Cat Number": "2075002-001",
                                "Part Number": "2075002-001"
                            },
                            {
                                "Cat Number": "2071547-001",
                                "Part Number": "2071547-001"
                            },
                            {
                                "Cat Number": "2070349-001",
                                "Part Number": "2070349-001"
                            },
                            {
                                "Cat Number": "2109060-001",
                                "Part Number": "2109060-001"
                            },
                            {
                                "Cat Number": "2109061-001",
                                "Part Number": "2109061-001"
                            }
                        ],
                        filtered_rows: [
                            {
                                "Cat Number": "2091100-001",
                                "Part Number": "2091100-001"
                            },
                            {
                                "Cat Number": "2041599-001",
                                "Part Number": "2041599-001"
                            },
                            {
                                "Cat Number": "2037672-001",
                                "Part Number": "2037672-001"
                            },
                            {
                                "Cat Number": "2107216-001",
                                "Part Number": "2107216-001"
                            },
                            {
                                "Cat Number": "2041342-001",
                                "Part Number": "2041342-001"
                            },
                            {
                                "Cat Number": "2041600-001",
                                "Part Number": "2041600-001"
                            },
                            {
                                "Cat Number": "2041616-001",
                                "Part Number": "2041616-001"
                            },
                            {
                                "Cat Number": "2041620-001",
                                "Part Number": "2041620-001"
                            },
                            {
                                "Cat Number": "2077793-001",
                                "Part Number": "2077793-001"
                            },
                            {
                                "Cat Number": "2070100-001",
                                "Part Number": "2070100-001"
                            },
                            {
                                "Cat Number": "2075002-001",
                                "Part Number": "2075002-001"
                            },
                            {
                                "Cat Number": "2071547-001",
                                "Part Number": "2071547-001"
                            },
                            {
                                "Cat Number": "2070349-001",
                                "Part Number": "2070349-001"
                            },
                            {
                                "Cat Number": "2109060-001",
                                "Part Number": "2109060-001"
                            },
                            {
                                "Cat Number": "2109061-001",
                                "Part Number": "2109061-001"
                            }
                        ],
                        data_types: {
                            "Cat Number": "object",
                            "Part Number": "object"
                        },
                        max_column_lengths: {
                            "Cat Number": 11,
                            "Part Number": 11
                        }
                    },
                    unmatched = {
                        columns: [
                            "Missing Part No."
                        ],
                        rows: [
                            {
                                "Missing Part No.": "Lullaby Warmer"
                            },
                            {
                                "Missing Part No.": "EMEA MIC POS"
                            },
                            {
                                "Missing Part No.": "SVC-MIC-ONESUPPORT"
                            },
                            {
                                "Missing Part No.": "SVC-MIC-STD-1"
                            },
                            {
                                "Missing Part No.": "Lullaby Resus Plus & Prime"
                            },
                            {
                                "Missing Part No.": "Gas Hoses for MIC"
                            },
                            {
                                "Missing Part No.": "1505-3869-000"
                            },
                            {
                                "Missing Part No.": "1505-3870-000"
                            },
                            {
                                "Missing Part No.": "MIC Microenvironments Accessory Bundle"
                            },
                            {
                                "Missing Part No.": "6600-0670-800"
                            },
                            {
                                "Missing Part No.": "MIC POS Enterprise"
                            },
                            {
                                "Missing Part No.": "SVC-MIC-ENTERPRISE-CMPM"
                            },
                            {
                                "Missing Part No.": "MIC Accessories"
                            },
                            {
                                "Missing Part No.": "2043935-001"
                            },
                            {
                                "Missing Part No.": "2045964-001"
                            }
                        ],
                        filtered_rows: [
                            {
                                "Missing Part No.": "Lullaby Warmer"
                            },
                            {
                                "Missing Part No.": "EMEA MIC POS"
                            },
                            {
                                "Missing Part No.": "SVC-MIC-ONESUPPORT"
                            },
                            {
                                "Missing Part No.": "SVC-MIC-STD-1"
                            },
                            {
                                "Missing Part No.": "Lullaby Resus Plus & Prime"
                            },
                            {
                                "Missing Part No.": "Gas Hoses for MIC"
                            },
                            {
                                "Missing Part No.": "1505-3869-000"
                            },
                            {
                                "Missing Part No.": "1505-3870-000"
                            },
                            {
                                "Missing Part No.": "MIC Microenvironments Accessory Bundle"
                            },
                            {
                                "Missing Part No.": "6600-0670-800"
                            },
                            {
                                "Missing Part No.": "MIC POS Enterprise"
                            },
                            {
                                "Missing Part No.": "SVC-MIC-ENTERPRISE-CMPM"
                            },
                            {
                                "Missing Part No.": "MIC Accessories"
                            },
                            {
                                "Missing Part No.": "2043935-001"
                            },
                            {
                                "Missing Part No.": "2045964-001"
                            }
                        ],
                        data_types: {
                            "Missing Part No.": "object"
                        },
                        max_column_lengths: {
                            "Missing Part No.": 38
                        }
                    }
            } else {
                imageSrc = image1;
                partNumbers = {
                    columns: [
                        "isMatched",
                        "Part Number",
                        "Reason"

                    ],
                    rows: [
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "LOGIQ E10 R4"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H44972LP"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H44901AE"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H44901AT"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H40452LG"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H4920HF"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H40472LT"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46622LM"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46622LN"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46622LR"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H46622LS"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46622LW"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H4918DR"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46672LT"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H44982LF"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H44982LJ"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H44982LG"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H4920MB"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H44972ED"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H46612LJ"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46612LE"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46612LD"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H4911JC"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H46612LF"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H4918BT"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H4915P"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46342LZ"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H44992LD"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "SV_US_ASEAN_ELITE"
                        }
                    ],
                    filtered_rows: [
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "LOGIQ E10 R4"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H44972LP"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H44901AE"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H44901AT"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H40452LG"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H4920HF"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H40472LT"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46622LM"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46622LN"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46622LR"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H46622LS"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46622LW"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H4918DR"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46672LT"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H44982LF"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H44982LJ"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H44982LG"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H4920MB"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H44972ED"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H46612LJ"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46612LE"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46612LD"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H4911JC"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "H46612LF"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H4918BT"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H4915P"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H46342LZ"
                        },
                        {
                            "isMatched": "true",
                            "Part Number": "H44992LD"
                        },
                        {
                            "isMatched": "false",
                            "Reason": "Item not available in PO",
                            "Part Number": "SV_US_ASEAN_ELITE"
                        }
                    ],
                    data_types: {
                        "isMatched": "object",
                        "Reason": "object",
                        "Part Number": "object"
                    },
                    max_column_lengths: {
                        "isMatched": 9,
                        "Reason": 10,
                        "Part Number": 17
                    }
                };
                matched = {
                    columns: [
                        "Cat Number",
                        "Part Number"
                    ],
                    rows: [
                        {
                            "Cat Number": "H44972LP",
                            "Part Number": "H44972LP"
                        },
                        {
                            "Cat Number": "H46622LM",
                            "Part Number": "H46622LM"
                        },
                        {
                            "Cat Number": "H46622LN",
                            "Part Number": "H46622LN"
                        },
                        {
                            "Cat Number": "H46622LR",
                            "Part Number": "H46622LR"
                        },
                        {
                            "Cat Number": "H46622LW",
                            "Part Number": "H46622LW"
                        },
                        {
                            "Cat Number": "H4918DR",
                            "Part Number": "H4918DR"
                        },
                        {
                            "Cat Number": "H46672LT",
                            "Part Number": "H46672LT"
                        },
                        {
                            "Cat Number": "H44982LF",
                            "Part Number": "H44982LF"
                        },
                        {
                            "Cat Number": "H44982LG",
                            "Part Number": "H44982LG"
                        },
                        {
                            "Cat Number": "H44972ED",
                            "Part Number": "H44972ED"
                        },
                        {
                            "Cat Number": "H46612LE",
                            "Part Number": "H46612LE"
                        },
                        {
                            "Cat Number": "H46612LD",
                            "Part Number": "H46612LD"
                        },
                        {
                            "Cat Number": "H4918BT",
                            "Part Number": "H4918BT"
                        },
                        {
                            "Cat Number": "H4915P",
                            "Part Number": "H4915P"
                        },
                        {
                            "Cat Number": "H46342LZ",
                            "Part Number": "H46342LZ"
                        },
                        {
                            "Cat Number": "H44992LD",
                            "Part Number": "H44992LD"
                        }
                    ],
                    filtered_rows: [
                        {
                            "Cat Number": "H44972LP",
                            "Part Number": "H44972LP"
                        },
                        {
                            "Cat Number": "H46622LM",
                            "Part Number": "H46622LM"
                        },
                        {
                            "Cat Number": "H46622LN",
                            "Part Number": "H46622LN"
                        },
                        {
                            "Cat Number": "H46622LR",
                            "Part Number": "H46622LR"
                        },
                        {
                            "Cat Number": "H46622LW",
                            "Part Number": "H46622LW"
                        },
                        {
                            "Cat Number": "H4918DR",
                            "Part Number": "H4918DR"
                        },
                        {
                            "Cat Number": "H46672LT",
                            "Part Number": "H46672LT"
                        },
                        {
                            "Cat Number": "H44982LF",
                            "Part Number": "H44982LF"
                        },
                        {
                            "Cat Number": "H44982LG",
                            "Part Number": "H44982LG"
                        },
                        {
                            "Cat Number": "H44972ED",
                            "Part Number": "H44972ED"
                        },
                        {
                            "Cat Number": "H46612LE",
                            "Part Number": "H46612LE"
                        },
                        {
                            "Cat Number": "H46612LD",
                            "Part Number": "H46612LD"
                        },
                        {
                            "Cat Number": "H4918BT",
                            "Part Number": "H4918BT"
                        },
                        {
                            "Cat Number": "H4915P",
                            "Part Number": "H4915P"
                        },
                        {
                            "Cat Number": "H46342LZ",
                            "Part Number": "H46342LZ"
                        },
                        {
                            "Cat Number": "H44992LD",
                            "Part Number": "H44992LD"
                        }
                    ],
                    data_types: {
                        "Cat Number": "object",
                        "Part Number": "object"
                    },
                    max_column_lengths: {
                        "Cat Number": 10,
                        "Part Number": 11
                    }
                };
                unmatched = {
                    columns: [
                        "Missing Part No."
                    ],
                    rows: [
                        {
                            "Missing Part No.": "LOGIQ E10 R4"
                        },
                        {
                            "Missing Part No.": "H44901AE"
                        },
                        {
                            "Missing Part No.": "H44901AT"
                        },
                        {
                            "Missing Part No.": "H40452LG"
                        },
                        {
                            "Missing Part No.": "H4920HF"
                        },
                        {
                            "Missing Part No.": "H40472LT"
                        },
                        {
                            "Missing Part No.": "H46622LS"
                        },
                        {
                            "Missing Part No.": "H44982LJ"
                        },
                        {
                            "Missing Part No.": "H4920MB"
                        },
                        {
                            "Missing Part No.": "H46612LJ"
                        },
                        {
                            "Missing Part No.": "H4911JC"
                        },
                        {
                            "Missing Part No.": "H46612LF"
                        },
                        {
                            "Missing Part No.": "SV_US_ASEAN_ELITE"
                        }
                    ],
                    filtered_rows: [
                        {
                            "Missing Part No.": "LOGIQ E10 R4"
                        },
                        {
                            "Missing Part No.": "H44901AE"
                        },
                        {
                            "Missing Part No.": "H44901AT"
                        },
                        {
                            "Missing Part No.": "H40452LG"
                        },
                        {
                            "Missing Part No.": "H4920HF"
                        },
                        {
                            "Missing Part No.": "H40472LT"
                        },
                        {
                            "Missing Part No.": "H46622LS"
                        },
                        {
                            "Missing Part No.": "H44982LJ"
                        },
                        {
                            "Missing Part No.": "H4920MB"
                        },
                        {
                            "Missing Part No.": "H46612LJ"
                        },
                        {
                            "Missing Part No.": "H4911JC"
                        },
                        {
                            "Missing Part No.": "H46612LF"
                        },
                        {
                            "Missing Part No.": "SV_US_ASEAN_ELITE"
                        }
                    ],
                    data_types: {
                        "Missing Part No.": "object"
                    },
                    max_column_lengths: {
                        "Missing Part No.": 17
                    }
                }
            }
            setImage(imageSrc)
            setPartNumbersData(partNumbers);
            setMatchedData(matched);
            setUnmatchedData(unmatched);
        }, 15000);
    };

    const onDocumentLoadSuccess = ({ numPages }) => {
        setNumPages(numPages);
    };

    return (
        <div className="content_container !gap-[0px]">
            <h2 className="page-heading m-0 justify-center">
                PO-Quotation Reconciliation Engine
            </h2>
            <div className="content-container">
                {/* Alert component if needed */}
                {/* <Alert
                    show={showAlert}
                    message={alertMessage}
                    type={alertType}
                    setShow={setShowAlert}
                /> */}

                <Backdrop
                    sx={{ color: '#fff', position: "absolute", borderRadius: "inherit", zIndex: (theme) => theme.zIndex.drawer + 1 }}
                    open={isLoading}
                >
                    <CircularProgress color="inherit" />
                </Backdrop>

                {/* Filter Section */}
                <Grid container spacing={1} justifyContent="center" alignItems="center" className="w-full">
                    <Grid size={{ xs: 3 }} className="autocomplete flex justify-center">
                        <VirtualizedAutocomplete
                            isMultiple={false}
                            isLoading={isFiltersLoading}
                            isObject={false}
                            isWritable={true}
                            filterOn="File"
                            options={["MYNT_PCS-EZ-07-2025_signed (003)_OP-760950.pdf", "250821006GE-LE10_OP-769460.pdf"]}
                            selectedOptions={selectedFile}
                            handleSelectChange={(_, newValue) => handleSelectFile(newValue)}
                        />
                    </Grid>
                    <Grid size={{ xs: 1.5 }} className="flex justify-center ml-[5px]">
                        <ButtonGroup variant="contained" disableElevation={true}>
                            <Button type="submit" className={`filter-button ${isFilterable && '!bg-[#322FC6]'}`} disabled={!isFilterable} onClick={handleFilter}>
                                Filter
                            </Button>
                        </ButtonGroup>
                    </Grid>
                </Grid>

                {/* Top Section */}
                <h2 className="page-heading justify-center">
                    {selectedFile && openModal ? "Post-Processing:" : "Pre-Processing:"}
                </h2>
                <Grid container spacing={4}>
                    {/* Left Card (Zoomable and Pannable Image) */}
                    <Grid size={{ xs: 6 }}>
                        <h2 className="page-heading mb-2 !text-[15px] justify-center">
                            Purchase Order
                        </h2>
                        <Card className="shadow-lg rounded-2xl">
                            <CardContent className="flex justify-center items-center h-[550px]">
                                {image &&
                                    <TransformWrapper
                                        initialScale={1}
                                        minScale={0.5}
                                        maxScale={10}
                                        wheel={{ step: 0.1, activationKeys: ["Control"] }} // Zoom only when Ctrl is held
                                        panning={{ disabled: false }} // Enable panning
                                        doubleClick={{ disabled: true }} // Disable double-click zoom
                                    >
                                        <TransformComponent>
                                            <img
                                                src={image}
                                                alt="Comparison Right Rotated"
                                                className="rounded-lg object-contain h-[550px] transform"
                                            />
                                        </TransformComponent>
                                    </TransformWrapper>
                                }
                            </CardContent>
                        </Card>
                    </Grid>

                    {/* Right Card (Matched Items DataTable) */}
                    <Grid size={{ xs: 6 }}>
                        <h2 className="page-heading mb-2 !text-[15px] justify-center">
                            Quotation
                        </h2>
                        <Card className="shadow-lg rounded-2xl">
                            <CardContent className="h-[550px]">
                                <LocalizationProvider dateAdapter={AdapterDayjs}>
                                    <MaterialReactDataTable
                                        ref={tableRefPartNumbers}
                                        title="Part Numbers"
                                        isWritable={false}
                                        showTotals={false}
                                        isLoading={false}
                                        showActions={false}
                                        globalFilterValue={globalFilterValue}
                                        tableData={PartNumbersData}
                                        setGlobalFilterValue={setGlobalFilterValue}
                                        handleGlobalFilter={handleGlobalFilter}
                                    />
                                </LocalizationProvider>
                            </CardContent>
                        </Card>
                    </Grid>
                </Grid>
                <hr className="mt-2" />

                {/* Bottom Section (Unmatched Items DataTable) */}
                <h2 className="page-heading justify-center">
                    Summary:
                </h2>
                <Grid container spacing={4}>
                    <Grid size={{ xs: 6 }}>
                        <h2 className="page-heading mb-2 !text-[15px] justify-center">
                            Matched Items
                        </h2>
                        <LocalizationProvider dateAdapter={AdapterDayjs}>
                            <MaterialReactDataTable
                                ref={tableRefMatched}
                                title="Matched Items"
                                isWritable={false}
                                isLoading={false}
                                showTotals={false}
                                showActions={false}
                                globalFilterValue={globalFilterValue}
                                tableData={matchedData}
                                setGlobalFilterValue={setGlobalFilterValue}
                                handleGlobalFilter={handleGlobalFilter}
                            />
                        </LocalizationProvider>
                    </Grid>
                    <Grid size={{ xs: 6 }}>
                        <h2 className="page-heading mb-2 !text-[15px] justify-center">
                            Unmatched Items
                        </h2>
                        <LocalizationProvider dateAdapter={AdapterDayjs}>
                            <MaterialReactDataTable
                                ref={tableRefUnmatched}
                                title="Unmatched Items"
                                isWritable={false}
                                isLoading={false}
                                showTotals={false}
                                showActions={false}
                                globalFilterValue={globalFilterValue}
                                tableData={unmatchedData}
                                setGlobalFilterValue={setGlobalFilterValue}
                                handleGlobalFilter={handleGlobalFilter}
                            />
                        </LocalizationProvider>
                    </Grid>
                </Grid>

                {/* Processing Modal */}
                <Modal open={openModal}>
                    <Box sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 400, bgcolor: 'background.paper', p: 4, borderRadius: 2, boxShadow: 24 }}>
                        <h3>Processing...</h3>
                        <p>
                            {step === 1 && 'Processing the file'}
                            {step === 2 && 'Checking if the file is PDF'}
                            {step === 3 && 'Checking if the file is image'}
                            {step === 4 && 'Extracting data'}
                            {step === 5 && 'Completing'}
                        </p>
                    </Box>
                </Modal>
            </div>
        </div>
    );
}