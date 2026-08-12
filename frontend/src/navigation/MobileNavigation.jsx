import React, { useEffect, useRef } from 'react';
import MenuIcon from '@mui/icons-material/Menu';
import CloseIcon from '@mui/icons-material/Close';
import IconButton from '@mui/material/IconButton';
import MenuList from '../components/MenuList';
import Notification from '../components/Notifications';
import Logo from '../assets/logo.png';
import { useNavigate } from 'react-router-dom';
const MobileNavigation = ({ currentUser, matches, collapsed, menuConfig, allowedRoutes, pathname, subMenuState, handleMenuClick, onMenuToggle = () => { }, handleSubMenuClick, handleLogout }) => {
  const menuRef = useRef(null);
  const navigate = useNavigate();
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (collapsed && menuRef.current && !menuRef.current.contains(event.target)) {
        onMenuToggle();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [collapsed, onMenuToggle]);

  return (
    <div className="mobile-nav">

      <div className='flex justify-between w-full'>
        <IconButton onClick={onMenuToggle} color="inherit" aria-label="menu">
          <MenuIcon />
        </IconButton>
        <Notification currentUser={currentUser} />
      </div>
      <div className={`mobile-menu-list relative ${collapsed ? 'open' : ''}`} ref={menuRef}>
        <div className="logo-section !justify-start !items-start">
          <img
            src={Logo}
            alt="GE"
            className="logo"
            onClick={() => navigate("/")}
          />
        </div>
        <div className="absolute top-2 right-2">
          <IconButton onClick={onMenuToggle} color="inherit" aria-label="close">
            <CloseIcon />
          </IconButton>
        </div>
        <MenuList
          currentUser={currentUser}
          matches={matches}
          collapsed={collapsed}
          menuConfig={menuConfig}
          allowedRoutes={allowedRoutes}
          pathname={pathname}
          subMenuState={subMenuState}
          handleMenuClick={handleMenuClick}
          handleSubMenuClick={handleSubMenuClick}
          handleLogout={handleLogout}
        />
      </div>
    </div>
  );
};

export default MobileNavigation;