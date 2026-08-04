declare module 'email-validator' {
    export function validate(email: string): boolean;
}

declare module 'opossum' {
    import { EventEmitter } from 'events';

    interface CircuitBreakerOptions {
        timeout?: number;
        errorThresholdPercentage?: number;
        resetTimeout?: number;
    }

    class CircuitBreaker<TArgs extends unknown[] = unknown[], TResult = unknown> extends EventEmitter {
        constructor(action: (...args: TArgs) => Promise<TResult> | TResult, options?: CircuitBreakerOptions);
        fire(...args: TArgs): Promise<TResult>;
    }

    export = CircuitBreaker;
}

declare module 'bcrypt' {
    export function genSalt(rounds?: number): Promise<string>;
    export function hash(data: string, saltOrRounds: string | number): Promise<string>;
    export function compare(data: string, encrypted: string): Promise<boolean>;

    const bcrypt: {
        genSalt: typeof genSalt;
        hash: typeof hash;
        compare: typeof compare;
    };

    export default bcrypt;
}

declare module 'jsonwebtoken' {
    export interface JwtPayload {
        aud?: string | string[];
        role?: string;
        [key: string]: unknown;
    }

    export interface SignOptions {
        issuer?: string;
        audience?: string;
        expiresIn?: number | string;
    }

    export function sign(
        payload: object,
        secretOrPrivateKey: string,
        options?: SignOptions
    ): string;

    export function verify(token: string, secretOrPublicKey: string): JwtPayload | string;

    const jwt: {
        sign: typeof sign;
        verify: typeof verify;
    };

    export default jwt;
}

declare module 'nodemailer' {
    export interface Transporter {
        sendMail(
            options: Record<string, unknown>,
            callback?: (error: Error | null, info?: unknown) => void
        ): Promise<unknown>;
    }

    export function createTransport(options: Record<string, unknown>): Transporter;

    const nodemailer: {
        createTransport: typeof createTransport;
    };

    export default nodemailer;
}
