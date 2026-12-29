import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'
import axios from 'axios'
import { STORAGE_KEYS } from '../../constants/authConstants.js'

const BASE_URL = import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'


function loadAuthFromStorage() {
  try {
    return {
      accessToken: localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN) || null,
      refreshToken: localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN) || null,
      user: JSON.parse(localStorage.getItem(STORAGE_KEYS.USER) || 'null'),
    }
  } catch {
    return { accessToken: null, refreshToken: null, user: null }
  }
}

function persistAuth(accessToken, refreshToken, user) {
  localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, accessToken)
  localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken)
  localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user))
}

function clearAuth() {
  Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key))
}


export const loginThunk = createAsyncThunk(
  'auth/login',
  async ({ email, password }, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(`${BASE_URL}/auth/login`, { email, password })
      return data
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Đăng nhập thất bại. Vui lòng thử lại.')
    }
  }
)

/** UC01: Gửi thông tin đăng ký — server sẽ gửi OTP */
export const registerThunk = createAsyncThunk(
  'auth/register',
  async (formData, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(`${BASE_URL}/auth/register`, formData)
      return data
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Đăng ký thất bại. Vui lòng thử lại.')
    }
  }
)


export const verifyOtpThunk = createAsyncThunk(
  'auth/verifyOtp',
  async ({ email, otp, purpose }, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(`${BASE_URL}/auth/verify-otp`, { email, otp, purpose })
      return data
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Mã OTP không hợp lệ hoặc đã hết hạn.')
    }
  }
)

export const resendOtpThunk = createAsyncThunk(
  'auth/resendOtp',
  async ({ email, purpose }, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(`${BASE_URL}/auth/resend-otp`, { email, purpose })
      return data
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Không thể gửi lại OTP lúc này.')
    }
  }
)


export const forgotPasswordThunk = createAsyncThunk(
  'auth/forgotPassword',
  async ({ email }, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(`${BASE_URL}/auth/forgot-password`, { email })
      return data
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Không tìm thấy tài khoản với email này.')
    }
  }
)


export const resetPasswordThunk = createAsyncThunk(
  'auth/resetPassword',
  async ({ email, resetToken, newPassword, confirmNewPassword }, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(`${BASE_URL}/auth/reset-password`, {
        email,
        resetToken,
        newPassword,
        confirmNewPassword,
      })
      return data
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Đặt lại mật khẩu thất bại.')
    }
  }
)


export const googleLoginThunk = createAsyncThunk(
  'auth/googleLogin',
  async ({ idToken, healthDisclaimerAccepted }, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(`${BASE_URL}/auth/google`, {
        idToken,
        healthDisclaimerAccepted,
      })
      return data
    } catch (err) {
      return rejectWithValue(err.response?.data?.message || 'Đăng nhập Google thất bại. Vui lòng thử lại.')
    }
  }
)


const { accessToken, refreshToken, user } = loadAuthFromStorage()

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user,
    accessToken,
    refreshToken,
    loading: false,
    error: null,
  },
  reducers: {
   
    tokenRefreshed(state, action) {
      state.accessToken = action.payload.accessToken
      localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, action.payload.accessToken)
      if (action.payload.refreshToken) {
        state.refreshToken = action.payload.refreshToken
        localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, action.payload.refreshToken)
      }
    },
    
    logout(state) {
      state.user = null
      state.accessToken = null
      state.refreshToken = null
      state.error = null
      clearAuth()
    },

    clearError(state) {
      state.error = null
    },

    userUpdated(state, action) {
      state.user = { ...state.user, ...action.payload }
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(state.user))
    },
  },
  extraReducers: (builder) => {
 
    function addAuthCases(thunk, onFulfilled) {
      builder
        .addCase(thunk.pending, (state) => {
          state.loading = true
          state.error = null
        })
        .addCase(thunk.fulfilled, (state, action) => {
          state.loading = false
          onFulfilled?.(state, action)
        })
        .addCase(thunk.rejected, (state, action) => {
          state.loading = false
          state.error = action.payload
        })
    }

    addAuthCases(loginThunk, (state, action) => {
      const { user, accessToken, refreshToken } = action.payload
      state.user = user
      state.accessToken = accessToken
      state.refreshToken = refreshToken
      persistAuth(accessToken, refreshToken, user)
    })

    addAuthCases(registerThunk)
    addAuthCases(verifyOtpThunk)
    addAuthCases(resendOtpThunk)
    addAuthCases(forgotPasswordThunk)
    addAuthCases(resetPasswordThunk)

   
    addAuthCases(googleLoginThunk, (state, action) => {
      if (action.payload?.requiresHealthDisclaimer) {
        return
      }
      const { user, accessToken, refreshToken } = action.payload
      state.user = user
      state.accessToken = accessToken
      state.refreshToken = refreshToken
      persistAuth(accessToken, refreshToken, user)
    })
  },
})

export const { tokenRefreshed, logout, clearError, userUpdated } = authSlice.actions


export const logoutThunk = createAsyncThunk(
  'auth/logoutThunk',
  async (_, { getState, dispatch }) => {
    const { accessToken, refreshToken } = getState().auth
    try {
      if (accessToken && refreshToken) {
        await axios.post(
          `${BASE_URL}/auth/logout`,
          { refreshToken },
          { headers: { Authorization: `Bearer ${accessToken}` } }
        )
      }
    } catch (err) {
      console.warn('[logoutThunk] Thu hồi token trên server thất bại hoặc mạng offline:', err?.message)
    } finally {
      dispatch(logout())
    }
  }
)

export default authSlice.reducer
