import { authApi } from '@/api/auth.api';
import { authSessionService } from '@/services/auth-session.service';
import { API_BASE_URL, ROUTES } from '@/utils/constants';

export const authService = {
  async login(payload: { email: string; password: string }) {
    const response = await authApi.login(payload);
    authSessionService.markSessionEstablished();
    return response.user;
  },

  async register(payload: { fullName: string; email: string; password: string }) {
    const response = await authApi.register(payload);
    return response;
  },

  async loginWithOtp(payload: { phone: string; loginToken: string }) {
    const response = await authApi.loginOtp(payload);
    authSessionService.markSessionEstablished();
    return response.user;
  },

  async logout() {
    try {
      await authApi.logout();
    } finally {
      authSessionService.clearSession('manual');
    }
  },

  redirectToGoogleOAuth(intendedRoute: string = ROUTES.home): void {
    const params = new URLSearchParams();
    params.set('next', intendedRoute);
    window.location.assign(`${API_BASE_URL}/auth/google/init?${params.toString()}`);
  },

  async requestPasswordReset(email: string) {
    return authApi.requestPasswordReset({ email });
  },

  async resetPassword(payload: { token: string; newPassword: string }) {
    return authApi.resetPassword(payload);
  },

  async requestLoginOtp(phone: string) {
    return authApi.requestLoginOtp({ phone });
  },

  async verifyLoginOtp(payload: { phone: string; otp: string }) {
    return authApi.verifyLoginOtp(payload);
  },

  async resendVerification(email: string) {
    return authApi.resendVerification({ email });
  },
};
