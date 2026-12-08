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
