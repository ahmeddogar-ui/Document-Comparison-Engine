import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import Logo from '../../assets/logo.png';
import axios from 'axios';

const ResetPassword = () => {

  // RESPONSIVENESS VARIABLES 
  const [matches, setMatches] = useState(window.matchMedia("(max-width: 768px)").matches);

  useEffect(() => {
    window
      .matchMedia("(max-width: 768px)")
      .addEventListener("change", (e) => setMatches(e.matches));
  }, []);


  /* API VARIABLES */
  const [isLoading, setIsLoading] = useState(false);
  const [alertSuccess, setAlertSuccess] = useState(null);
  const [alertError, setAlertError] = useState(null);
  const navigate = useNavigate();

  /* EMAIL VARIABLES */
  const [email, setEmail] = useState(null);

  const handleChange = (event) => {
    if (typeof event.target.value !== "undefined" && event.target.value !== "") {
      const emailPattern = new RegExp(
        /^(('[\w\s-]+')|([\w-]+(?:\.[\w-]+)*))(@((?:[\w-]+\.)*\w[\w-]{0,66})\.([a-z]{2,6}(?:\.[a-z]{2})?)$)|(@\[?((25[0-5]\.|2[0-4][0-9]\.|1[0-9]{2}\.|[0-9]{1,2}\.))((25[0-5]|2[0-4][0-9]|1[0-9]{2}|[0-9]{1,2})\.){2}(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[0-9]{1,2})\]?$)/i
      );

      if (!emailPattern.test(event.target.value)) {
        event.target.setCustomValidity("Please enter a valid email address.");
      } else {
        event.target.setCustomValidity("");
      }

      setEmail(event.target.value);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setIsLoading(true);
    setAlertSuccess(null);
    setAlertError(null);

    await axios({
      method: "post",
      url: "/api/ForgotPassword",
      data: { email }
    })
      .then((response) => {
        setIsLoading(false);
        const { status, data } = response;

        if (status === 200 || status === 202) {
          setAlertSuccess(data?.data);
          setTimeout(() => setAlertSuccess(null), 6000);
        } else {
          setAlertError("An error occurred while processing your request. Please try again later or contact the site administrator.");
          setTimeout(() => setAlertError(null), 6000);
        }
      })
      .catch((error) => {
        console.log("Forgot Password Api: ", error);
        setIsLoading(false);
        setAlertError(
          error?.response?.status === 429
            ? "Request limit exceeded. Your account is temporarily disabled. Please contact the site administrator."
            : "An error occurred while processing your request. Please try again later or contact the site administrator."
        );
        setTimeout(() => setAlertError(null), 6000);
      });
  };

  return (
    <Box className="login-background" sx={{ display: "flex", minHeight: "100vh", backgroundColor: matches ? "#3D9BA1 !important" : "" }}>
      <Box
        className="login-left"
        sx={{
          width: '50%',
          color: "#fff",
          p: 6,
          display: matches ? " none" : "flex",
          flexDirection: "column",
          justifyContent: "center",
          textAlign: 'center'
        }}
      >
          <Box className="flex flex-col gap-2" sx={{ mb: 4, textAlign: 'left', height: '200px' }}>
          <Typography variant="h4" fontWeight="bold" className="!text-[#ffffff]">
            Welcome
          </Typography>
          <Typography variant="h5" mt={2} className="!text-[#ffffff]">
            Northwind
          </Typography>
          <Typography variant="body1" mt={2} maxWidth="400px" className="!text-[#ffffff]">
            Register your property business to manage operations seamlessly — from listings and occupants
            to maintenance, finances, and customer relations.
          </Typography>
        </Box>
      </Box>

      {/* Right Form Section */}
      <Box className={`login-right relative ${matches ? "!w-[100%]" : ""}`}>
        <div className='w-[400px] h-[50px]'>
          {alertSuccess && (
            <Alert severity="success" sx={{ width: '100%', fontSize: '13px' }}>
              {alertSuccess}
            </Alert>
          )}
          {alertError && (
            <Alert severity="error" sx={{ width: '100%', fontSize: '13px' }}>
              {alertError}
            </Alert>
          )}
        </div>
        <div className="logo-section !h-auto">
          <img
            src={Logo}
            alt="GE"
            className="logo !h-[70px]"
            onClick={() => navigate("/")}
          />
        </div>
        <div className="flex items-center justify-center h-full">
          <h2 className={`page_heading m-0 ${matches && '!text-[#ffffff]'}`}>
            Reset Password
          </h2>
        </div>
        <Card className='login-card'>
          <CardContent sx={{ p: '0 20px 10px 20px' }}>
            <form onSubmit={handleSubmit} className='flex flex-col gap-[21px]'>
              <Box className="form-group">
                <input
                  type="email"
                  id="email"
                  name="email"
                  className="form-control"
                  placeholder="Enter Email"
                  onChange={handleChange}
                  required
                  style={{ width: "100%", padding: "5px 15px", borderRadius: "8px", border: "1px solid #ccc" }}
                />
              </Box>

              <Box className="register-link" sx={{ textAlign: 'right', position: "relative", zIndex: 2 }}>
                <Link to="/login" className="site_links"><i>Back To Login</i></Link>
              </Box>

              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={isLoading}
                className="!bg-[var(--customPrimary)]"
                sx={{ fontSize: "12px" }}
              >
                {isLoading ? 'Submitting...' : 'Submit'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
};

export default ResetPassword;