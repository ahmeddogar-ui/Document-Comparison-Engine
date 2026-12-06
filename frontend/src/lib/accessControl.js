import { roles } from '../constants/roles.constant';
import { routes } from '../constants/routes.constant';

const accessControl = {
    [roles[1]]: {
        routes: {
            [routes.setNewPassword]: ["read", "write"],
            [routes.dashboard]: ["read", "write"],
            [routes.requests]: ["read", "write"],
            [routes.editProfile]: ["read", "write"],
            [routes.requestDetails]: ["read", "write"],
            [routes.requestComments]: ["read", "write"],
            [routes.newRequest]: ["read", "write"],
            [routes.myProperties]: ["read", "write"],
            [routes.myHome]: ["read", "write"],
            [routes.support]: ["read", "write"],
            [routes.contactUs]: ["read", "write"],
        },
        features: {}
    },
    [roles[2]]: {
        routes: {
            [routes.setNewPassword]: ["read", "write"],
            [routes.dashboard]: ["read", "write"],
            [routes.requests]: ["read", "write"],
            [routes.userManagement]: ["read", "write"],
            [routes.addUser]: ["read", "write"],
            [routes.editProfile]: ["read", "write"],
            [routes.requestDetails]: ["read", "write"],
            [routes.requestComments]: ["read", "write"],
            [routes.newRequest]: ["read", "write"],
            [routes.entitiesCompany]: ["read", "write"],
            [routes.entitiesUnits]: ["read", "write"],
            [routes.entitiesInstallations]: ["read", "write"],
            [routes.snagList]: ["read", "write"],
            [routes.snagListAdd]: ["read", "write"],
            [routes.snagListEdit]: ["read", "write"],
            [routes.bulkUpload]: ["read", "write"],
            [routes.bulkUploadTemplates]: ["read", "write"],
            [routes.support]: ["read", "write"],
            [routes.contactUs]: ["read", "write"],
        },
        features: {}
    },
    [roles[3]]: {
        routes: {
            [routes.setNewPassword]: ["read", "write"],
            [routes.dashboard]: ["read", "write"],
            [routes.requests]: ["read"],
            [routes.entitiesTechnician]: ["read", "write"],
            [routes.editProfile]: ["read", "write"],
            [routes.requestDetails]: ["read", "write"],
            [routes.requestComments]: ["read", "write"],
            [routes.support]: ["read", "write"],
            [routes.contactUs]: ["read", "write"],
        },
        features: {}
    },
    [roles[4]]: {
        routes: {
            [routes.setNewPassword]: ["read", "write"],
            [routes.dashboard]: ["read", "write"],
            [routes.requests]: ["read"],
            [routes.requestDetails]: ["read", "write"],
            [routes.requestComments]: ["read", "write"],
            [routes.support]: ["read", "write"],
            [routes.contactUs]: ["read", "write"],
        },
        features: {}
    },
    [roles[5]]: {
        routes: {
            [routes.setNewPassword]: ["read", "write"],
            [routes.dashboard]: ["read", "write"],
            [routes.newRequest]: ["read", "write"],
            [routes.requests]: ["read", "write"],
            [routes.editProfile]: ["read", "write"],
            [routes.requestDetails]: ["read", "write"],
            [routes.requestComments]: ["read", "write"],
            [routes.support]: ["read", "write"],
            [routes.contactUs]: ["read", "write"],
        },
        features: {}
    },
    [roles[6]]: {
        routes: {
            [routes.dashboard]: ["read", "write"],
            [routes.requests]: ["read"],
            [routes.requestDetails]: ["read", "write"],
            [routes.requestComments]: ["read", "write"],
            [routes.support]: ["read", "write"],
            [routes.contactUs]: ["read", "write"],
        },
        features: {}
    },
    [roles[7]]: {
        routes: {
            [routes.dashboard]: ["read", "write"],
            [routes.setNewPassword]: ["read", "write"],
            [routes.accountManagement]: ["read", "write"],
            [routes.addUser]: ["read", "write"],
            [routes.entitiesCountry]: ["read", "write"],
            [routes.entitiesCity]: ["read", "write"],
            [routes.entitiesCompany]: ["read", "write"],
            [routes.entitiesServiceProviderType]: ["read", "write"],
            [routes.support]: ["read", "write"],
            [routes.contactUs]: ["read", "write"],
        },
        features: {}
    }
};

export default accessControl;

export const checkPermission = (role, route, action) => {
    const roleAccess = accessControl[role];

    if (!roleAccess) return false;

    // Check against all defined routes in accessControl
    for (const definedRoute in roleAccess.routes) {
        // Replace :params with regex wildcard
        const pattern = definedRoute.replace(/:[^/]+/g, "([^/]+)");
        const regex = new RegExp(`^${pattern}$`);

        if (regex.test(route)) {
            return roleAccess.routes[definedRoute]?.includes(action) || false;
        }
    }

    return false;
};


const getRoutePermissions = (roleAccess, route) => {
    const permissions = roleAccess.routes?.[route] || [];

    return {
        isReadable: permissions.includes("read"),
        isWritable: permissions.includes("write")
    };
};

const getFeaturePermissions = (roleAccess, feature) => {
    if (feature === "approvableDocuments") {
        const approvableDocuments = roleAccess.features?.approvableDocuments || {};

        return Object.entries(approvableDocuments).reduce((accumulator, [document, permissions]) => {
            accumulator[document] = {
                isReadable: permissions.includes("read"),
                isWritable: permissions.includes("write")
            };

            return accumulator;
        }, {});
    }
    else if (feature === "businessUnits") {
        return roleAccess.features?.businessUnits || [];
    }
    else if (feature === "documents") {
        const documents = roleAccess.features?.documents || [];

        return {
            isReadable: documents.includes("read"),
            isWritable: documents.includes("write")
        };
    }

    return null;
};

export const getPermissions = (role, route = null, feature = null) => {
    const roleAccess = accessControl[role];

    // Return default permissions (none) if the role is undefined
    if (!roleAccess) {
        return { isReadable: false, isWritable: false };
    }

    if (route) {
        // Get permissions for the route
        return getRoutePermissions(roleAccess, route);
    }
    else if (feature) {
        // Get permissions for the feature
        return getFeaturePermissions(roleAccess, feature);
    }

    // Default return if neither route nor feature is provided
    return { isReadable: false, isWritable: false };
};