import { ROLE_SECRET_KEY_1, ROLE_SECRET_KEY_2, ROLE_SECRET_KEY_3, ROLE_SECRET_KEY_4, ROLE_SECRET_KEY_5, ROLE_SECRET_KEY_6, ROLE_SECRET_KEY_7 } from '../config/env';

export const roles = {
    1: ROLE_SECRET_KEY_1,
    2: ROLE_SECRET_KEY_2,
    3: ROLE_SECRET_KEY_3,
    4: ROLE_SECRET_KEY_4,
    5: ROLE_SECRET_KEY_5,
    6: ROLE_SECRET_KEY_6,   
    7: ROLE_SECRET_KEY_7,
};


export const rolesMap = new Map([
    [ROLE_SECRET_KEY_1, "Occupant"],
    [ROLE_SECRET_KEY_2, "Developer"],
    [ROLE_SECRET_KEY_3, "Service Provider"],
    [ROLE_SECRET_KEY_4, "Lawyer"],
    [ROLE_SECRET_KEY_5, "Strata"],
    [ROLE_SECRET_KEY_6, "Insurance Provider"],
    [ROLE_SECRET_KEY_7, "Infoarc Admin"]
]);