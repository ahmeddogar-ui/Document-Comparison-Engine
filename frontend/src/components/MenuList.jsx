import { Menu, MenuItem } from 'react-pro-sidebar';

const MenuList = ({ menuConfig = [], pathname = null, handleMenuClick = () => { } }) => (
    <Menu className="mt-3" closeOnClick>
        <div className="menu-list">
            {menuConfig.map((menu) => (
                <div key={menu.key}>
                    <MenuItem
                        icon={menu.icon}
                        active={pathname === menu.path}
                        className="single-dropdown"
                        onClick={() => handleMenuClick(menu.path)}
                    >
                        {menu.label}
                    </MenuItem>
                </div>
            ))}
        </div>
    </Menu>
);

export default MenuList;
