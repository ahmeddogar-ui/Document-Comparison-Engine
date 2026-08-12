import { useState, useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { rolesMap } from '../../constants/roles.constant';
import { setUser } from '../../store/slices/user';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import Alert from '@mui/material/Alert';
import Logo from '../../assets/logo.png';
import axios from 'axios';
import { CircularProgress, Grid } from '@mui/material';
import routeControl from '../../lib/routeControl';

const Login = () => {

  // RESPONSIVENESS VARIABLES 
  const [matches, setMatches] = useState(window.matchMedia("(max-width: 768px)").matches);

  /* API VARIABLES */
  const [isLoading, setIsLoading] = useState(false);
  const [alertError, setAlertError] = useState(null)
  const dispatch = useDispatch();
  const navigate = useNavigate();

  /* AUTHORIZATION VARIABLES */
  const [isLoggedOut, setIsLoggedOut] = useState(localStorage.getItem("isLoggedOut"));

  /* PASSWORD VARIABLES */
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    window
      .matchMedia("(max-width: 768px)")
      .addEventListener("change", (e) => setMatches(e.matches));
  }, []);

  useEffect(() => {
    const handleNavigationTiming = () => {
      const perfEntries = performance.getEntriesByType("navigation");

      if (perfEntries.length > 0) {
        const navigationEntry = perfEntries[0];

        if (navigationEntry.type === "reload") {
          localStorage.removeItem("isLoggedOut");
          setIsLoggedOut(false);
        }
      }
    };

    window.addEventListener("load", handleNavigationTiming);

    const timeout = setTimeout(() => {
      localStorage.removeItem("isLoggedOut");
      setIsLoggedOut(false);
    }, 3000);

    return () => {
      window.removeEventListener("load", handleNavigationTiming);
      clearTimeout(timeout);
    }
  }, [isLoggedOut]);

  const handleToggleShowPassword = () => {
    setShowPassword(previousShowPassword => !previousShowPassword);
  }

  const handleEmailChange = (event) => {
    if (typeof event.target.value !== "undefined" && event.target.value !== "") {

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(event.target.value)) {
        event.target.setCustomValidity("Please enter a valid email address.");
      }
      else {
        event.target.setCustomValidity("");
      }
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault();

    setIsLoading(true);
    setAlertError(null);
    setIsLoggedOut(false);

    const email = event.target.elements[0].value.toLowerCase();
    const password = event.target.elements[1].value;

    await axios({
      method: "post",
      url: "/api/AuthenticateUser",
      data: {
        email,
        password
      }
    })
      .then((response) => {
        setIsLoading(false);
        const { status, data } = response;

        if (status === 200) {
          if (data.login) {
            const {
              id,
              first_name,
              last_name,
              role,
              firstLogin,
              developer_id,
              strata_id,
              lawyer_id,
              occupant_id,
              service_provider_id,
              insurance_provider_id,
              country,
            } = data || {};
            // Validate role securely
            console.log(data,'response data')
            if (!rolesMap.has(role)) {
              setAlertError("Invalid Credentials!");
              setTimeout(() => setAlertError(null), 6000);

              return;
            }

            dispatch(setUser({
              id,
              first_name,
              last_name,
              email,
              role,
              login: true,
              developer_id,
              strata_id,
              lawyer_id,
              occupant_id,
              service_provider_id,
              insurance_provider_id,
              country
            }));
            navigate(firstLogin ? "/set-new-password" : routeControl[role]?.default);
          }
          else {
            setAlertError(data?.data);
            setTimeout(() => setAlertError(null), 6000);
          }
        }
        else if (status === 202) {
          setAlertError(data?.data);
          setTimeout(() => setAlertError(null), 6000);
        }
        else {
          setAlertError("An error occurred while processing your request. Please try again later or contact the site administrator.");
          setTimeout(() => setAlertError(null), 6000);
        }
      })
      .catch((error) => {
        console.log("Login Api: ", error);
        setIsLoading(false);
        setAlertError(
          error?.response?.status === 429
            ? "Login attempts exceeded. Your account is temporarily disabled. Please contact the site administrator."
            : "An error occurred while processing your request. Please try again later or contact the site administrator."
        );
        setTimeout(() => setAlertError(null), 6000);
      });
  }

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
        <Box className='w-[400px] h-[50px]'
          sx={{
            position: 'absolute',
            top: '-90px',
            left: '50%',
            transform: 'translateX(-50%)'
          }}
        >
          {isLoggedOut && !alertError && (
            <Alert severity="success" sx={{ width: '100%', fontSize: '13px' }}>
              Logged Out Successfully.
            </Alert>
          )}
          {alertError && (
            <Alert severity="error" sx={{ width: '100%', fontSize: '13px' }}>
              {alertError}
            </Alert>
          )}
        </Box>
        <div className="logo-section !h-auto">
          <img
            src={Logo}
            alt="GE"
            className="logo !h-[70px]"
            onClick={() => navigate("/")}
          />
        </div>
        <div className="flex items-center justify-center h-full">
          <h2 className={`page_heading m-0 ${matches && '!text-[#ffffff]'} !text-[20px]`}>
            Login
          </h2>
        </div>
        <Card className='login-card'>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: 1 }}>
          </Box>
          <CardContent sx={{ p: '0 20px 10px 20px' }}>
            <form onSubmit={handleSubmit} className='flex flex-col gap-[21px]'>
              <Box className="form-group">
                <input
                  type="text"
                  id="email"
                  name="email"
                  className="form-control"
                  placeholder="Email"
                  onChange={handleEmailChange}
                  required
                  style={{ width: "100%", padding: "5px 15px", borderRadius: "8px", border: "1px solid #ccc" }}
                />
              </Box>

              <Box className="form-group password-container">
                <input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  name="password"
                  placeholder="Password"
                  className="form-control"
                  required
                  style={{ width: "100%", padding: "5px 15px", borderRadius: "8px", border: "1px solid #ccc" }}
                />
                {showPassword ? (
                  <VisibilityOffIcon
                    onClick={handleToggleShowPassword}
                    sx={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", cursor: "pointer" }}
                  />
                ) : (
                  <VisibilityIcon
                    onClick={handleToggleShowPassword}
                    sx={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", cursor: "pointer" }}
                  />
                )}
              </Box>

              <Box className="register-link" sx={{ textAlign: 'right', position: "relative", zIndex: 2 }}>
                <Link to="/reset-password" className="site_links"><i>Forgot Password?</i></Link>
              </Box>
              <Grid container spacing={"10px"} justifyContent="center" alignItems="center">
                <Grid size={{ xs: 12 }} className="flex justify-center">
                  <Button
                    type="submit"
                    variant="outlined"
                    size="large"
                    disabled={isLoading}
                    className="btn_primary custom_btn !text-[#ffffff] w-[100%]"
                    sx={{ fontSize: "12px" }}
                  >
                    {isLoading ? <CircularProgress color="inherit" size={20} /> : 'Sign In'}
                  </Button>
                </Grid>
              </Grid>
            </form>
          </CardContent>
        </Card>
      </Box>

    </Box>
  );
}

export default Login;