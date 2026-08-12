import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  id: 40,
  first_name: "Hamza",
  last_name: "Nadeem",
  email: "hamza_nadeem@pms.com",
  role: "gAAAAABnTyfPmG5dlWP8VGEz1-qfcfNpDvugk8WSeyG3i9AlJp0HwAsthVF7Ih6ggf8i8defA6ob1dfilQa8Ic0ONY0EvWX5wsRZ4o4bSAQOalMeKNJfMadrjiG3qaMWu1IHVl5AUFn8",
  login: true,
  developer_id: 8,
  strata_id: null,
  lawyer_id: null,
  occupant_id: null,
  service_provider_id: null,
  insurance_provider_id: null
};

const user = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUser: (state, action) => {
      const {
        id,
        first_name,
        last_name,
        email,
        role,
        login,
        developer_id,
        strata_id,
        lawyer_id,
        occupant_id,
        service_provider_id,
        insurance_provider_id
      } = action.payload;

      state.id = id;
      state.first_name = first_name;
      state.last_name = last_name;
      state.email = email;
      state.role = role;
      state.login = login;
      state.developer_id = developer_id;
      state.strata_id = strata_id;
      state.lawyer_id = lawyer_id;
      state.occupant_id = occupant_id;
      state.service_provider_id = service_provider_id;
      state.insurance_provider_id = insurance_provider_id;
    },
    resetUser: (state) => {
      Object.assign(state, initialState);
    }
  }
});

export const { setUser, resetUser } = user.actions;
export default user.reducer;