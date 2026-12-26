import { useState, useEffect } from 'react';
import { Sidebar } from 'react-pro-sidebar';
import { useLocation, useNavigate } from 'react-router-dom';
import MenuIcon from '@mui/icons-material/Menu';
import MenuOpenIcon from '@mui/icons-material/MenuOpen';
import FactCheckIcon from '@mui/icons-material/FactCheck';
import IconButton from '@mui/material/IconButton';
import Logo from '../assets/logo.png';
import MenuList from '../components/MenuList';
import MobileNavigation from './MobileNavigation';

const MOBILE_QUERY = "(max-width: 768px)";

const SideBar = ({ component }) => {
  const [matches, setMatches] = useState(window.matchMedia(MOBILE_QUERY).matches);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuCollapsed, setMobileMenuCollapsed] = useState(false);

  const menuConfig = [
    {
      key: "dashboard",
      label: "AI Dashboard",
      path: "/",
      icon: <FactCheckIcon sx={{ fontSize: collapsed ? '20px' : '17px' }} />
    },
  ];

  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY);
    const onChange = (e) => setMatches(e.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    setCollapsed(true);
  }, [pathname]);

  const handleMobileMenuToggle = () => {
    setMobileMenuCollapsed(!mobileMenuCollapsed);
  };

  const handleMenuClick = (path) => {
    if (matches) {
      handleMobileMenuToggle();
    }
    navigate(path);
  };

  return (
    <div className="flex w-screen">
      {matches ? (
        <MobileNavigation
          onMenuToggle={handleMobileMenuToggle}
          collapsed={mobileMenuCollapsed}
          menuConfig={menuConfig}
          pathname={pathname}
          handleMenuClick={handleMenuClick}
        />
      ) : (
        <Sidebar collapsed={collapsed}>
          <div className={`flex w-full gap-2 justify-between items-center px-3 mt-2 ${collapsed && "flex-col-reverse"}`}>
            <div className="logo-section">
              <img
                src={Logo}
                alt="Logo"
                className="logo"
                onClick={() => navigate("/")}
              />
            </div>

            <IconButton onClick={() => setCollapsed(!collapsed)}>
              {collapsed ? (
                <MenuIcon className="header-icon" />
              ) : (
                <MenuOpenIcon className="header-icon" />
              )}
            </IconButton>
          </div>

          <div className="menu-list-container">
            <MenuList
              menuConfig={menuConfig}
              pathname={pathname}
              handleMenuClick={handleMenuClick}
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
