import { roles } from '../constants/roles.constant';
import { routes } from '../constants/routes.constant';

const routeControl = {
    login: {
        default: routes.login,
        [routes.login]: routes.login,
        [routes.resetPassword]: routes.resetPassword,
        [routes.changePassword]: routes.changePassword
    },
    [roles[1]]: {
        default: routes.dashboard,
        [routes.dashboard]: routes.dashboard,
        [routes.setNewPassword]: routes.setNewPassword,
        [routes.editProfile]: routes.editProfile,
        [routes.requestDetails]: routes.requestDetails,
        [routes.requestComments]: routes.requestComments,
        [routes.newRequest]: routes.newRequest,
        [routes.requests]: routes.requests,
        [routes.myProperties]: routes.myProperties,
        [routes.myHome]: routes.myHome,
        [routes.support]: routes.support,
        [routes.contactUs]: routes.contactUs,
        [routes.pageNotFound]: routes.pageNotFound
    },
    [roles[2]]: {
        default: routes.dashboard,
        [routes.dashboard]: routes.dashboard,
        [routes.setNewPassword]: routes.setNewPassword,
        [routes.userManagement]: routes.userManagement,
        [routes.addUser]: routes.addUser,
        [routes.editProfile]: routes.editProfile,
        [routes.requestDetails]: routes.requestDetails,
        [routes.requestComments]: routes.requestComments,
        [routes.newRequest]: routes.newRequest,
        [routes.requests]: routes.requests,
        [routes.entitiesCompany]: routes.entitiesCompany,
        [routes.entitiesUnits]: routes.entitiesUnits,
        [routes.entitiesInstallations]: routes.entitiesInstallations,
        [routes.snagList]: routes.snagList,
        [routes.snagListAdd]: routes.snagListAdd,
        [routes.snagListEdit]: routes.snagListEdit,
        [routes.bulkUpload]: routes.bulkUpload,
        [routes.bulkUploadTemplates]: routes.bulkUploadTemplates,
        [routes.support]: routes.support,
        [routes.contactUs]: routes.contactUs,
        [routes.pageNotFound]: routes.pageNotFound
    },
    [roles[3]]: {
        default: routes.dashboard,
        [routes.dashboard]: routes.dashboard,
        [routes.setNewPassword]: routes.setNewPassword,
        [routes.entitiesTechnician]: routes.entitiesTechnician,
        [routes.editProfile]: routes.editProfile,
        [routes.requestDetails]: routes.requestDetails,
        [routes.requestComments]: routes.requestComments,
        [routes.requests]: routes.requests,
        [routes.support]: routes.support,
        [routes.contactUs]: routes.contactUs,
        [routes.pageNotFound]: routes.pageNotFound
    },
    [roles[4]]: {
        default: routes.dashboard,
        [routes.dashboard]: routes.dashboard,
        [routes.setNewPassword]: routes.setNewPassword,
        [routes.requestDetails]: routes.requestDetails,
        [routes.requestComments]: routes.requestComments,
        [routes.requests]: routes.requests,
        [routes.support]: routes.support,
        [routes.contactUs]: routes.contactUs,
        [routes.pageNotFound]: routes.pageNotFound
    },
    [roles[5]]: {
        default: routes.dashboard,
        [routes.newRequest]: routes.newRequest,
        [routes.dashboard]: routes.dashboard,
        [routes.setNewPassword]: routes.setNewPassword,
        [routes.editProfile]: routes.editProfile,
        [routes.requestDetails]: routes.requestDetails,
        [routes.requestComments]: routes.requestComments,
        [routes.requests]: routes.requests,
        [routes.support]: routes.support,
        [routes.contactUs]: routes.contactUs,
        [routes.pageNotFound]: routes.pageNotFound
    },
    [roles[6]]: {
        default: routes.dashboard,
        [routes.dashboard]: routes.dashboard,
        [routes.requestDetails]: routes.requestDetails,
        [routes.requestComments]: routes.requestComments,
        [routes.requests]: routes.requests,
        [routes.support]: routes.support,
        [routes.contactUs]: routes.contactUs,
        [routes.pageNotFound]: routes.pageNotFound
    },
    [roles[7]]: {
        default: routes.dashboard,
        [routes.dashboard]: routes.dashboard,
        [routes.setNewPassword]: routes.setNewPassword,
        [routes.accountManagement]: routes.accountManagement,
        [routes.addUser]: routes.addUser,
        [routes.entitiesCountry]: routes.entitiesCountry,
        [routes.entitiesCity]: routes.entitiesCity,
        [routes.entitiesCompany]: routes.entitiesCompany,
        [routes.entitiesServiceProviderType]: routes.entitiesServiceProviderType,
        [routes.support]: routes.support,
        [routes.contactUs]: routes.contactUs,
        [routes.pageNotFound]: routes.pageNotFound
    }
};

export default routeControl;

export const getDefaultPage = (role) => {
    const roleAccess = routeControl[role];
    return roleAccess?.default || null;
};