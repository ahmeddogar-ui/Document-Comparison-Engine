import { BrowserRouter } from "react-router-dom";
import { Backdrop, Box, Typography } from "@mui/material";
import WifiOffIcon from "@mui/icons-material/WifiOff";

import { UserProvider } from "./contexts/UserContext";
import { LogoutModalProvider } from "./contexts/LogoutModalContext";
import { SessionProvider } from "./contexts/SessionContext";

import LogoutModal from "./components/LogoutModal";
import RouterLinks from "./routes/RouterLinks";
import ErrorBoundary from "./components/ErrorBoundary";
import useInternetStatus from "./components/useInternetStatus";

import "./styles/general.css";
import "./styles/login.css";
import "./styles/MaterialReactTable.css";
import "./styles/muiStyles.css";
import "./styles/navbar.css";
import "./styles/sidebar.css";
import "./styles/responsiveness.css";

const App = () => {
  const isOnline = useInternetStatus();

  return (
    <BrowserRouter>
      <ErrorBoundary>
        <UserProvider>
          <LogoutModalProvider>
            <SessionProvider>

              {/* 🔴 INTERNET OFF BACKDROP */}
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

              {/* 🟢 YOUR APP */}
              <RouterLinks />
              <LogoutModal />

            </SessionProvider>
          </LogoutModalProvider>
        </UserProvider>
      </ErrorBoundary>
    </BrowserRouter>
  );
};

export default App;
