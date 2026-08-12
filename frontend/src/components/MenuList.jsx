import { Menu, MenuItem, SubMenu } from 'react-pro-sidebar';
import RoleLabel from '../components/RoleLabel';
import LogoutIcon from '@mui/icons-material/Logout';
import Tooltip from '@mui/material/Tooltip';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';

const MenuList = ({ currentUser = null, collapsed = false, matches = false, menuConfig = [], allowedRoutes = [], pathname = null, subMenuState = {}, handleMenuClick = () => { }, handleSubMenuClick = () => { }, handleLogout = () => { } }) => {

    const filterSubMenu = (subMenu) =>
        subMenu?.reduce((filteredSubMenu, item) => {
            // Helper function to check if item.path matches an allowed route (exact or dynamic)
            const isRouteAllowed = (path) => {
                // Check for exact match
                if (allowedRoutes.includes(path)) {
                    return true;
                }

                // Check for dynamic route match (e.g., /kyc/requests matches /kyc/requests/:kyc_id)
                return allowedRoutes.some(route => {
                    if (route.includes(":")) {
                        // Extract static prefix (e.g., /kyc/requests/:kyc_id -> /kyc/requests)
                        const staticPrefix = route.split("/:").at(0);
                        return path === staticPrefix;
                    }
                    return false;
                });
            };

            if (item.subMenu) {
                const nestedFilteredSubMenu = filterSubMenu(item.subMenu);

                if (nestedFilteredSubMenu.length > 0 || isRouteAllowed(item.path)) {
                    filteredSubMenu.push({ ...item, subMenu: nestedFilteredSubMenu });
                }
            }
            else if (isRouteAllowed(item.path)) {
                filteredSubMenu.push(item);
            }

            return filteredSubMenu;
        }, []) || [];

    console.log(currentUser, 'currentUser')
    return (
        <Menu className="mt-3" closeOnClick>
            <div className="menu-list">
                {menuConfig.map((menu) => {
                    const isSubMenuOpen = subMenuState[menu.key] ||
                        (menu.key === "account" && pathname.includes("account"));
                    const filteredSubMenu = filterSubMenu(menu.subMenu);

                    return (
                        <div key={menu.key}>
                            {/* {menu.key === "account" && (
                                <Divider 
                                    sx = {{ 
                                        borderColor: 'white',
                                        borderBottomWidth: 'thick',
                                        marginTop: '0.5em'
                                    }}
                                />
                            )} */}

                            {filteredSubMenu.length > 0 && menu.subMenu ? (
                                <SubMenu
                                    key={menu.key}
                                    icon={menu.icon}
                                    label={menu.label}
                                    open={isSubMenuOpen}
                                    onOpenChange={() => handleSubMenuClick(menu.key)}
                                >
                                    {filteredSubMenu.map((item) => {
                                        const isNestedSubMenuOpen = subMenuState[item.key];

                                        return (
                                            item.subMenu ? (
                                                <SubMenu
                                                    key={item.key}
                                                    label={item.label}
                                                    open={isNestedSubMenuOpen}
                                                    onOpenChange={() => handleSubMenuClick(item.key)}
                                                >
                                                    {item.subMenu.map((nestedItem) => (
                                                        <MenuItem
                                                            key={nestedItem.path}
                                                            active={pathname === nestedItem.path}
                                                            onClick={() =>
                                                                handleMenuClick(nestedItem.path, {
                                                                    selectedBusinessUnit: nestedItem.businessUnit
                                                                })
                                                            }
                                                        >
                                                            {nestedItem.label}
                                                        </MenuItem>
                                                    ))}
                                                </SubMenu>
                                            ) : (
                                                <MenuItem
                                                    key={item.path}
                                                    active={pathname === item.path}
                                                    onClick={() =>
                                                        handleMenuClick(item.path, {
                                                            selectedBusinessUnit: item.businessUnit
                                                        })
                                                    }
                                                >
                                                    {item.label}
                                                </MenuItem>
                                            )
                                        );
                                    })}
                                </SubMenu>
                            ) : (
                                allowedRoutes.includes(menu.path) && (
                                    <MenuItem
                                        key={menu.key}
                                        icon={menu.icon}
                                        active={pathname === menu.path || (pathname === "/" && menu.path === "/") || (pathname === "/user-management/add-user" && (menu.path === "/user-management" || menu.path === "/account-management"))}
                                        className="single-dropdown"
                                        onClick={() => handleMenuClick(menu.path, {}, true)}
                                    >
                                        {menu.label}
                                    </MenuItem>
                                )
                            )}
                        </div>
                    );
                })}
            </div>

        </Menu>
    );
}

export default MenuList;