import { useState, useRef, useEffect } from "react";
import { Backdrop, Box, Button, Grid, TextField, Typography } from '@mui/material';
import Alert from "../../components/Alert";
import Loader from "../../components/Loader";
import withAuth from "../../lib/withAuth";
import { roles } from "../../constants/roles.constant";
import axios from "axios";
import { abortController } from "../../utils/abortController";
import useSessionExpire from "../../hooks/useSessionExpire";
import BackPress from "../../components/BackPress";

const ContactUs = ({ logOut = () => { } }) => {
  const triggerSessionExpire = useSessionExpire();
  const formRef = useRef(null);

  const [isLoading, setIsLoading] = useState(false);
  const [showAlert, setShowAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    message: "",
  });
  const [matches, setMatches] = useState(window.matchMedia("(max-width: 768px)").matches);

  useEffect(() => {
    window
      .matchMedia("(max-width: 768px)")
      .addEventListener("change", (e) => setMatches(e.matches));
  }, []);
  const handleChange = (e) => {
    const { name, value } = e.target;
    const input = e.target;

    setFormData(prev => ({ ...prev, [name]: value }));

    // ── VALIDATION (same style as AddUserDialog) ─────────────────────
    if (name === "name") {
      if (!value.trim()) {
        input.setCustomValidity("Name is required.");
      } else if (!/^[a-zA-ZÀ-ÿ]+([-,.' ]{1}[a-zA-ZÀ-ÿ]+)*$/.test(value.trim())) {
        input.setCustomValidity(
          "Please enter a valid name (e.g. John, Marie-Claire O'Connor). Only letters, spaces, hyphens, apostrophes and periods allowed."
        );
      } else {
        input.setCustomValidity("");
      }
    }

    else if (name === "email") {
      if (!value.trim()) {
        input.setCustomValidity("Email address is required.");
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) {
        input.setCustomValidity("Please enter a valid email address (e.g. user@example.com).");
      } else {
        input.setCustomValidity("");
      }
    }

    else if (name === "message") {
      const trimmed = value.trim();
      if (!trimmed) {
        input.setCustomValidity("Message is required.");
      } else if (trimmed.length < 10) {
        input.setCustomValidity("Message must be at least 10 characters long.");
      } else if (trimmed.length > 1000) {
        input.setCustomValidity("Message cannot exceed 1000 characters.");
      } else {
        input.setCustomValidity("");
      }
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    // Trigger native validation (shows our custom messages)
    if (!formRef.current?.checkValidity()) {
      formRef.current?.reportValidity();
      return;
    }

    setIsLoading(true);
    setShowAlert(false);

    try {
      const response = await axios.post("/api/ContactUs", {
        name: formData.name.trim(),
        email: formData.email.toLowerCase().trim(),
        message: formData.message.trim(),
      }, { signal: abortController.signal });

      if (response.status === 200) {
        setAlertMessage("Contact request submitted successfully. You will receive an email shortly.");
        setAlertType("success");
        setShowAlert(true);

        // Reset everything cleanly
        setFormData({ name: "", email: "", message: "" });
        formRef.current?.reset();
        // Clear any remaining custom validity
        Array.from(formRef.current.elements).forEach(el => el.setCustomValidity(""));
      }
    } catch (error) {
      if (axios.isCancel(error)) return;

      const status = error?.response?.status;
      setAlertMessage(
        status === 400
          ? error.response.data.message || "Invalid data."
          : status === 403
            ? "Session expired. Please log in again."
            : status === 429
              ? "Too many requests. Please try again later."
              : "Failed to send message. Please try again."
      );
      setAlertType("error");
      setShowAlert(true);

      if (status === 403) triggerSessionExpire();
      if ([429, 401].includes(status)) setTimeout(logOut, 3000);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="content_container contact_us_container">

      <Alert
        show={showAlert}
        message={alertMessage}
        type={alertType}
        setShow={setShowAlert}
      />

      <Backdrop
        sx={{
          color: "#fff",
          position: "absolute",
          borderRadius: "inherit",
          zIndex: (theme) => theme.zIndex.drawer + 1,
        }}
        open={isLoading}
      >
        <Loader />
      </Backdrop>

      <Box className="flex items-center justify-center md:justify-start sm:w-auto md:w-[50%] gap-[10px]">
        <BackPress />
        <Grid size={{ xs: 12, sm: 12 }} className="flex items-center">
          <h2 className="page_heading m-0">
            Contact Us
          </h2>
        </Grid>
      </Box>

      <form className="flex justify-center" onSubmit={handleSubmit} ref={formRef} noValidate>
        <Grid container spacing={"10px"} justifyContent="center" alignItems="center">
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
                disabled={isLoading}
              >
                {isLoading ? "Submitting..." : "Submit"}
              </Button>
            </Grid>
          </Grid>
          <Grid size={{ xs: 12, md: 12 }} className="flex justify-center">
            <Typography variant="body2" align="center" color="#666">
              Get in touch with us using the information below. We're available to help with any inquiries,
              technical support, or partnership opportunities.
            </Typography>
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              name="name"
              label="Enter Name"
              required
              fullWidth
              variant="outlined"
              margin="normal"
              slotProps={{ style: { borderRadius: '8px' } }}
              value={formData.name}
              onChange={handleChange}
            />
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              name="email"
              label="Enter Your Email"
              type="email"
              required
              fullWidth
              variant="outlined"
              margin="normal"
              slotProps={{ style: { borderRadius: '8px' } }}
              value={formData.email}
              onChange={handleChange}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 8 }}>
            <TextField
              name="message"
              label="Describe Issue..."
              fullWidth
              variant="outlined"
              margin="normal"
              required
              multiline
              rows={4}
              slotProps={{ style: { borderRadius: '8px' } }}
              value={formData.message}
              onChange={handleChange}
              sx={{
                backgroundColor: '#fff',
                '& .MuiOutlinedInput-root': {
                  borderRadius: '4px',
                  padding: "0px"
                }
              }}
            />
          </Grid>
        </Grid>
      </form>

    </div>
  );
};

const ContactUsWithAuth = withAuth(ContactUs)([roles[1], roles[2], roles[3], roles[4], roles[5], roles[6], roles[7]]);
export default ContactUsWithAuth;