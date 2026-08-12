import { useContext } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { LogoutModalContext } from '../contexts/LogoutModalContext';
import { PermissionsProvider } from '../contexts/PermissionsContext';
import { routes } from '../constants/routes.constant';
import useUser from '../hooks/useUser';
import ProtectedRoute from './ProtectedRoute';
import Sidebar from '../navigation/SideBar';
import Login from '../pages/authentication/Login';
import SetNewPassword from '../pages/authentication/SetNewPassword';
import ResetPassword from '../pages/authentication/ResetPassword';
import ChangePassword from '../pages/authentication/ChangePassword';
import UserManagement from '../pages/users/UserManagement';
import AddUser from '../pages/users/AddUser';
import EditProfile from '../pages/profile/EditProfile';
import Dashboard from '../pages/dashboard/Dashboard';
import PageNotAccessible from '../PageNotAccessible';
import PageNotFound from '../PageNotFound';
import FAQ from '../pages/support/FAQ';
import ContactUs from '../pages/support/ContactUs';
import Home from '../pages/home/Home';

const RouterLinks = () => {
    const { pathname } = useLocation();

    /* AUTHENTICATION VARIABLES */
    const currentUser = useUser();
    const { handleLogout } = useContext(LogoutModalContext);

    const isValidPath = () => {
        return Object.values(routes).some(route => route === pathname);
    }

    return (
        <PermissionsProvider role={currentUser?.role} logOut={handleLogout}>
            <Routes>
                <Route
                    path="/login"
                    element={<Login />}
                />

                <Route
                    path="/set-new-password"
                    element={
                        <SetNewPassword
                            currentUser={currentUser}
                            logOut={handleLogout}
                        />
                    }
                />

                <Route
                    path="/reset-password"
                    element={<ResetPassword currentUser={currentUser} />}
                />

                <Route
                    path="/change-password/user/:id"
                    element={<ChangePassword currentUser={currentUser} />}
                />

                {/* ⚠️ DEMO ONLY — LOCAL CHANGE, DO NOT COMMIT ⚠️
                    Was: isAllowed={!!currentUser}
                    The login posts to /api/AuthenticateUser, which belongs to the
                    boilerplate this project was built from and does not exist in
                    the reconciliation API — so the dashboard was unreachable.
                    Restore the line above before this goes anywhere real. */}
                <Route element={<ProtectedRoute isAllowed={true} />}>
                    <Route
                        path="/"
                        element={
                            <Sidebar
                                currentUser={currentUser}
                                component={<Dashboard logOut={handleLogout} />}
                                logOut={handleLogout}
                            />
                        }
                    />

                    <Route
                        path="/account-management"
                        element={
                            <Sidebar
                                currentUser={currentUser}
                                component={<UserManagement logOut={handleLogout} />}
                                logOut={handleLogout}
                            />
                        }
                    />

                    <Route
                        path="/user-management"
                        element={
                            <Sidebar
                                currentUser={currentUser}
                                component={<UserManagement logOut={handleLogout} />}
                                logOut={handleLogout}
                            />
                        }
                    />

                    <Route
                        path="/user-management/add-user"
                        element={
                            <Sidebar
                                currentUser={currentUser}
                                component={<AddUser logOut={handleLogout} />}
                                logOut={handleLogout}
                            />
                        }
                    />

                    <Route
                        path="/account/edit-profile"
                        element={
                            <Sidebar
                                currentUser={currentUser}
                                component={<EditProfile logOut={handleLogout} />}
                                logOut={handleLogout}
                            />
                        }
                    />


                    <Route
                        path="/home"
                        element={
                            <Sidebar
                                currentUser={currentUser}
                                component={<Home logOut={handleLogout} />}
                                logOut={handleLogout}
                            />
                        }
                    />

                    <Route
                        path="/support"
                        element={
                            <Sidebar
                                currentUser={currentUser}
                                component={<FAQ logOut={handleLogout} />}
                                logOut={handleLogout}
                            />
                        }
                    />

                    <Route
                        path="/support/contact-us"
                        element={
                            <Sidebar
                                currentUser={currentUser}
                                component={<ContactUs logOut={handleLogout} />}
                                logOut={handleLogout}
                            />
                        }
                    />
                </Route>

                <Route
                    path="*"
                    element={currentUser
                        ? pathname !== "/" && isValidPath()
                            ? <PageNotAccessible />
                            : <PageNotFound />
                        : <Navigate to="/login" replace={true} />
                    }
                />
            </Routes>
        </PermissionsProvider>
    );
}

export default RouterLinks;