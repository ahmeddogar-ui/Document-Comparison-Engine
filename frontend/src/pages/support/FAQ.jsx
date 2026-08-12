import React, { useEffect, useState } from 'react';
import { Accordion, AccordionSummary, AccordionDetails, Typography, Grid, Button, Box } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { useNavigate } from 'react-router-dom';
import BackPress from '../../components/BackPress';

const FAQ = () => {

    const [matches, setMatches] = useState(window.matchMedia("(max-width: 768px)").matches);

    useEffect(() => {
        window
            .matchMedia("(max-width: 768px)")
            .addEventListener("change", (e) => setMatches(e.matches));
    }, []);
    const navigate = useNavigate();
    return (
        <div className="content_container faq_container">
            <Box className="responsive_request_header flex items-center justify-between">
                <Box className="flex items-center sm:w-auto md:w-[50%]">
                    <BackPress />
                    <h2 className="page_heading m-2">     Frequently Asked Questions</h2>
                </Box>
            </Box>
                <Grid
                    container
                    spacing={"10px"}
                    justifyContent={"center"}
                >
                    <Grid size={{ xs: 12 }} className="flex justify-center gap-2">
                        <Button
                           size="small"
                            type="submit"
                            variant="contained"
                            className="btn_primary custom_btn"
                            onClick={() => navigate("/support/contact-us")}
                        >
                            Contact Us
                        </Button>
                    </Grid>
                </Grid>

            <Grid container spacing={2}>
                <Grid size={{ xs: 12, sm: 12 }} className="flex flex-col gap-[10px]">
                    <Accordion>
                        <AccordionSummary
                            expandIcon={<ExpandMoreIcon />}
                            aria-controls="panel1a-content"
                            id="panel1a-header"
                        >
                            <strong
                                style={{
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    lineHeight: '22px',
                                }}
                            >
                                How to add emergency contacts?
                            </strong>
                        </AccordionSummary>
                        <AccordionDetails>
                            <Typography
                                sx={{
                                    fontSize: '12px',
                                    fontWeight: 500,
                                    lineHeight: '22px',
                                }}
                            >
                                Lorem ipsum dolor sit amet consectetur. Est sed vulputate amet
                                habitasse neque in proin condimentum dictum. Urna sit velit metus
                                viverra enim et semper cras. Consectetur aliquam neque ac
                                auctor nunc. Nullam tempor dignissim nibh nunc pharetra mi
                                commodo velit.
                            </Typography>
                        </AccordionDetails>
                    </Accordion>
                    <Accordion>
                        <AccordionSummary
                            expandIcon={<ExpandMoreIcon />}
                            aria-controls="panel2a-content"
                            id="panel2a-header"
                        >
                            <strong
                                style={{
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    lineHeight: '22px',
                                }}
                            >
                                How to link the GE device with App?
                            </strong>
                        </AccordionSummary>
                        <AccordionDetails>
                            <Typography
                                sx={{
                                    fontSize: '12px',
                                    fontWeight: 500,
                                    lineHeight: '22px',
                                }}
                            >
                                Lorem ipsum dolor sit amet consectetur. Est sed vulputate amet
                                habitasse neque in proin condimentum dictum. Urna sit velit metus
                                viverra enim et semper cras. Consectetur aliquam neque ac
                                auctor nunc. Nullam tempor dignissim nibh nunc pharetra mi
                                commodo velit.
                            </Typography>
                        </AccordionDetails>
                    </Accordion>
                    <Accordion>
                        <AccordionSummary
                            expandIcon={<ExpandMoreIcon />}
                            aria-controls="panel3a-content"
                            id="panel3a-header"
                        >
                            <strong
                                style={{
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    lineHeight: '22px',
                                }}
                            >
                                How the cancel the alert?
                            </strong>
                        </AccordionSummary>
                        <AccordionDetails>
                            <Typography
                                sx={{
                                    fontSize: '12px',
                                    fontWeight: 500,
                                    lineHeight: '22px',
                                }}
                            >
                                Lorem ipsum dolor sit amet consectetur. Est sed vulputate amet
                                habitasse neque in proin condimentum dictum. Urna sit velit metus
                                viverra enim et semper cras. Consectetur aliquam neque ac
                                auctor nunc. Nullam tempor dignissim nibh nunc pharetra mi
                                commodo velit.
                            </Typography>
                        </AccordionDetails>
                    </Accordion>
                    <Accordion>
                        <AccordionSummary
                            expandIcon={<ExpandMoreIcon />}
                            aria-controls="panel4a-content"
                            id="panel4a-header"
                        >
                            <strong
                                style={{
                                    fontSize: '14px',
                                    fontWeight: 600,
                                    lineHeight: '22px',
                                }}
                            >
                                How to use the GE App?
                            </strong>
                        </AccordionSummary>
                        <AccordionDetails>
                            <Typography
                                sx={{
                                    fontSize: '12px',
                                    fontWeight: 500,
                                    lineHeight: '22px',
                                }}
                            >
                                Lorem ipsum dolor sit amet consectetur. Est sed vulputate amet
                                habitasse neque in proin condimentum dictum. Urna sit velit metus
                                viverra enim et semper cras. Consectetur aliquam neque ac
                                auctor nunc. Nullam tempor dignissim nibh nunc pharetra mi
                                commodo velit.
                            </Typography>
                        </AccordionDetails>
                    </Accordion>
                </Grid>
            </Grid>

        </div>
    );
};

export default FAQ;