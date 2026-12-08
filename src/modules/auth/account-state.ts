export interface ProfileActionState {
  ok?: boolean;
  error?: string;
  fieldErrors?: {
    displayName?: string;
    bio?: string;
  };
}

export interface VerificationActionState {
  ok?: boolean;
  error?: string;
  message?: string;
  delivered?: boolean;
  devHint?: boolean;
}

export interface ForgotPasswordState {
  ok?: boolean;
  message?: string;
  fieldErrors?: {
    email?: string;
  };
}

export interface ResetPasswordState {
  error?: string;
  fieldErrors?: {
    password?: string;
    confirmPassword?: string;
  };
}

export interface EmailChangeRequestState {
  ok?: boolean;
  error?: string;
  message?: string;
  delivered?: boolean;
  devHint?: boolean;
  pendingEmail?: string;
  fieldErrors?: {
    email?: string;
    password?: string;
  };
}

export interface EmailChangeConfirmState {
  ok?: boolean;
  error?: string;
}

export interface SecurityActionState {
  ok?: boolean;
  message?: string;
  error?: string;
}

export interface DeleteAccountState {
  error?: string;
  fieldErrors?: {
    password?: string;
    confirmation?: string;
  };
}
