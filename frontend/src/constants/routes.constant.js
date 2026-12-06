import { ROLE_SECRET_KEY_1, ROLE_SECRET_KEY_2, ROLE_SECRET_KEY_3, ROLE_SECRET_KEY_4, ROLE_SECRET_KEY_5, ROLE_SECRET_KEY_6, ROLE_SECRET_KEY_7 } from '../config/env';

export const routes = {
  login: "/login",
  dashboard: "/",
  setNewPassword: "/set-new-password",
  resetPassword: "/reset-password",
  changePassword: "/change-password/user/:id",
  accountManagement: "/account-management",
  userManagement: "/user-management",
  addUser: "/user-management/add-user",
  editProfile: "/account/edit-profile",
  requestDetails: "/request/:claim_id",
  requestComments: "/request/comments/:claim_id",
  requests: "/requests",
  newRequest: "/new-request",
  myProperties: "/properties",
  myHome: "/home",
  entitiesCountry: "/entities/country",
  entitiesCity: "/entities/city",
  entitiesCompany: "/entities/company",
  entitiesUnits: "/entities/units",
  entitiesInstallations: "/entities/installations",
  entitiesServiceProviderType: "/entities/service-provider-type",
  entitiesTechnician: "/entities/technician",
  snagList: "/snag-list",
  snagListAdd: "/snag-list/add",
  snagListEdit: "/snag-list/edit/:snag_list_id",
  support: "/support",
  contactUs: "/support/contact-us",
  bulkUpload: "/bulk-upload",
  bulkUploadTemplates: "/bulk-upload/templates",
  pageNotFound: "*"
};

export const allowedRoutesByRole = {
  [ROLE_SECRET_KEY_1]: [
    routes.dashboard,
    routes.editProfile,
    routes.requestDetails,
    routes.requestComments,
    routes.requests,
    routes.newRequest,
    routes.myProperties,
    routes.myHome,
    routes.support,
    routes.contactUs
  ],
  [ROLE_SECRET_KEY_2]: [
    routes.dashboard,
    routes.userManagement,
    routes.addUser,
    routes.editProfile,
    routes.requestDetails,
    routes.requestComments,
    routes.requests,
    routes.newRequest,
    routes.entitiesCompany,
    routes.entitiesUnits,
    routes.entitiesInstallations,
    routes.snagList,
    routes.snagListAdd,
    routes.snagListEdit,
    routes.support,
    routes.bulkUpload,
    routes.bulkUploadTemplates,
    routes.contactUs
  ],
  [ROLE_SECRET_KEY_3]: [
    routes.dashboard,
    routes.requests,
    routes.newRequest,
    routes.entitiesTechnician,
    routes.editProfile,
    routes.requestDetails,
    routes.requestComments,
    routes.support,
    routes.contactUs
  ],
  [ROLE_SECRET_KEY_4]: [
    routes.dashboard,
    routes.requests,
    routes.newRequest,
    routes.requestDetails,
    routes.requestComments,
    routes.support,
    routes.contactUs
  ],
  [ROLE_SECRET_KEY_5]: [
    routes.dashboard,
    routes.requests,
    routes.newRequest,
    routes.editProfile,
    routes.requestDetails,
    routes.requestComments,
    routes.support,
    routes.contactUs
  ],
  [ROLE_SECRET_KEY_6]: [
    routes.dashboard,
    routes.requests,
    routes.requestDetails,
    routes.requestComments,
    routes.support,
    routes.contactUs
  ],
  [ROLE_SECRET_KEY_7]: [
    routes.dashboard,
    routes.accountManagement,
    routes.addUser,
    routes.entitiesCountry,
    routes.entitiesCity,
    routes.entitiesCompany,
    routes.entitiesServiceProviderType,
    routes.support,
    routes.contactUs
  ],
};

export const getRoutesByRole = (role) => allowedRoutesByRole[role] ?? [];