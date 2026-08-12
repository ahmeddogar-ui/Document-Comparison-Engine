import { useState, useEffect, useMemo, useContext } from 'react';
import { Sidebar } from 'react-pro-sidebar';
import { useLocation, useNavigate } from 'react-router-dom';
import { allowedRoutesByRole } from '../constants/routes.constant';
import MenuList from '../components/MenuList';
import MenuIcon from '@mui/icons-material/Menu';
import MenuOpenIcon from '@mui/icons-material/MenuOpen';
import DashboardIcon from '@mui/icons-material/Dashboard';
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import FormatListBulletedIcon from '@mui/icons-material/FormatListBulleted';
import RequestQuoteIcon from '@mui/icons-material/RequestQuote';
import IconButton from '@mui/material/IconButton';
import Logo from '../assets/logo.png';
import { LogoutModalContext } from '../contexts/LogoutModalContext';
import MobileNavigation from './MobileNavigation';
import LocationCityIcon from "@mui/icons-material/LocationCity";
import HomeIcon from "@mui/icons-material/Home";
import { PictureAsPdf, Storage } from '@mui/icons-material';
import FactCheckIcon from '@mui/icons-material/FactCheck';

import Notification from '../components/Notifications';

const SideBar = ({ currentUser, component }) => {
  const { handleLogout } = useContext(LogoutModalContext);
  const [matches, setMatches] = useState(window.matchMedia("(max-width: 768px)").matches);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  /* AUTHORIZATION VARIABLES */
  const getAllowedRoutes = (role) => allowedRoutesByRole[role] || allowedRoutesByRole.default;
  const allowedRoutes = useMemo(() => getAllowedRoutes(currentUser?.role), [currentUser?.role]);

  /* MOBILE VIEW VARIABLES */
  const [collapsed, setCollapsed] = useState(false);
  const [selectedMenuItem, setSelectedMenuItem] = useState(pathname);
  const [mobileMenuCollapsed, setMobileMenuCollapsed] = useState(false)

  /* MENU VARIABLES */
  const menuConfig = useMemo(() => [
    {
      key: "dashboard",
      label: "AI Dashboard",
      path: "/",
      icon: <FactCheckIcon sx={{ fontSize: collapsed ? '20px' : '17px' }} />
    },
  ], [collapsed]);

  /* SUB-MENU VARIABLES */
  const initialSubMenuState = {
    dashboard: pathname.includes("dashboard"),
    entities: pathname.includes("entities"),
    bulkUpload: pathname.includes("bulkUpload"),
    account: pathname.includes("account"),
  };
  const [subMenuState, setSubMenuState] = useState(initialSubMenuState);

  useEffect(() => {
    window
      .matchMedia("(max-width: 768px)")
      .addEventListener("change", (e) => setMatches(e.matches));
  }, []);

  useEffect(() => {
    setCollapsed(true);
  }, [pathname]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setSubMenuState((previousSubMenuState) => ({
        dashboard: previousSubMenuState.dashboard && selectedMenuItem.includes("dashboard"),
        entities: previousSubMenuState.entities && selectedMenuItem.includes("entities"),
        bulkUpload: previousSubMenuState.bulkUpload && selectedMenuItem.includes("bulkUpload"),
        account: previousSubMenuState.account && selectedMenuItem.includes("account"),
      }));
    }, 10000);

    return () => clearTimeout(timeout);
  }, [selectedMenuItem, subMenuState]);

  const handleMenuClick = (menuItem, state = {}, isNotSubMenu = false) => {
    setSelectedMenuItem(menuItem);
    if (matches) {
      handleMobileMenuToggle();
    }
    navigate(menuItem, { state });

    if (isNotSubMenu) {
      setSubMenuState({
        dashboard: false,
        entities: false,
        bulkUpload:false,
        account: false,
      });
    }
  };

  const handleSubMenuClick = (menu) => {
    setSubMenuState((previousSubMenuState) => ({
      dashboard: menu === "dashboard" ? !previousSubMenuState.dashboard : false,
      entities: menu === "entities" ? !previousSubMenuState.entities : false,
      bulkUpload: menu === "bulkUpload" ? !previousSubMenuState.bulkUpload : false,
      account: menu === "account" ? !previousSubMenuState.account : false,
    }));
  };

  const logoutTrigger = () => {
    handleLogout();
  };

  const handleMobileMenuToggle = () => {
    setMobileMenuCollapsed(!mobileMenuCollapsed);
  };

  return (
    <div className="flex w-screen">
      {matches ? (
        <MobileNavigation
          onMenuToggle={handleMobileMenuToggle}
          currentUser={currentUser}
          matches={matches}
          collapsed={mobileMenuCollapsed}
          menuConfig={menuConfig}
          allowedRoutes={allowedRoutes}
          pathname={pathname}
          subMenuState={subMenuState}
          handleMenuClick={handleMenuClick}
          handleSubMenuClick={handleSubMenuClick}
          handleLogout={logoutTrigger}
        />
      ) : (
        <Sidebar collapsed={matches || collapsed}>
          <div className={`flex w-full gap-2 justify-between items-center px-3 mt-2 ${(matches || collapsed) && "flex-col-reverse"}`}>
            <div className="logo-section">
              <img
                src={Logo}
                alt="GE"
                className="logo"
                onClick={() => navigate("/")}
              />
            </div>

            {/* <Notification currentUser={currentUser} /> */}

            {!matches && (
              <IconButton onClick={() => setCollapsed(!collapsed)}>
                {collapsed ? (
                  <MenuIcon className="header-icon" />
                ) : (
                  <MenuOpenIcon className="header-icon" />
                )}
              </IconButton>
            )}
          </div>

          <div className="menu-list-container">
            <MenuList
              currentUser={currentUser}
              collapsed={matches || collapsed}
              menuConfig={menuConfig}
              allowedRoutes={allowedRoutes}
              pathname={pathname}
              subMenuState={subMenuState}
              handleMenuClick={handleMenuClick}
              handleSubMenuClick={handleSubMenuClick}
              handleLogout={logoutTrigger}
            />
          </div>
        </Sidebar>
      )}

      <div className={`content_section ${matches ? (mobileMenuCollapsed ? "blurred" : "") : collapsed ? "collapsed" : ""}`}>
        {matches && mobileMenuCollapsed && <div className="content-overlay"></div>}
        <div className="content_inner">
          {component ? component : ""}
        </div>
      </div>
    </div>
  );
};

export default SideBar;