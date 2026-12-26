import { BrowserRouter } from "react-router-dom";
import { Backdrop, Box, Typography } from "@mui/material";
import WifiOffIcon from "@mui/icons-material/WifiOff";

import RouterLinks from "./routes/RouterLinks";
import ErrorBoundary from "./components/ErrorBoundary";
import useInternetStatus from "./hooks/useInternetStatus";

import "./styles/general.css";
import "./styles/muiStyles.css";
import "./styles/navbar.css";
import "./styles/sidebar.css";
import "./styles/responsiveness.css";

const App = () => {
  const isOnline = useInternetStatus();

  return (
    <BrowserRouter>
      <ErrorBoundary>
        <Backdrop
          open={!isOnline}
          sx={{
            zIndex: (theme) => theme.zIndex.modal + 1000,
            color: "#fff",
            backgroundColor: "rgba(0,0,0,0.85)",
          }}
        >
          <Box textAlign="center">
            <WifiOffIcon sx={{ fontSize: 48, mb: 1 }} />
            <Typography variant="h6">
              No Internet Connection
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              Please check your internet and try again.
            </Typography>
          </Box>
        </Backdrop>

        <RouterLinks />
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default App;
