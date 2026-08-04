export interface BaseAccount {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    code?: string;
}

export interface UserAccount extends BaseAccount {
    userId: number;
}

export interface DentistAccount extends BaseAccount {
    dentistId: number;
    officeId: number;
}

export type Account = UserAccount | DentistAccount;

export interface LoginPayload {
    email: string;
    password: string;
    requestId: string;
}

export interface RegistrationPayload extends LoginPayload {
    firstName: string;
    lastName: string;
    passwordCheck: string;
    officeId?: number;
}

export interface ModifyUserPayload {
    idToken: string;
    oldPassword: string;
    newPassword?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    officeId?: number;
}

export interface ResetPasswordPayload {
    newPassword: string;
    email: string;
    userCode: string;
    requestId: string;
}

export interface EmailCodePayload {
    email: string;
    requestId: string;
}
