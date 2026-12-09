export interface ProfileActionState {
  ok?: boolean;
  error?: string;
  fieldErrors?: {
    displayName?: string;
    bio?: string;
  };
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
