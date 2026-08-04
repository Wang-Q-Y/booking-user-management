import jwt, { JwtPayload } from 'jsonwebtoken';
import { MqttClient } from 'mqtt';
import { DentistAccount, UserAccount } from '../types/user';

const authenticationResponseTopic = 'dentistimo/authentication/response';
const registerDentistTopic = 'dentistimo/register/dentist';
const loginDentistTopic = 'dentistimo/login/dentist';

type DentistJwtSource = DentistAccount;

type UserJwtSource = UserAccount;

function getJwtSecret(): string {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET is not defined');
    }

    return process.env.JWT_SECRET;
}

export async function handleVerifyIdTokenRequest(
    topic: string,
    payload: Buffer,
    client: MqttClient
): Promise<void> {
    const { idToken } = JSON.parse(payload.toString()) as { idToken: string };

    try {
        const decoded = jwt.verify(idToken, getJwtSecret()) as JwtPayload;
        console.log(decoded);

        if (decoded.role === 'User') {
            console.log('Authorized');
            client.publish(
                authenticationResponseTopic,
                JSON.stringify({
                    status: 'Authorized',
                    id: decoded.aud,
                    role: 'User',
                })
            );
        } else if (decoded.role === 'Dentist') {
            console.log('Authorized');
            client.publish(
                authenticationResponseTopic,
                JSON.stringify({
                    status: 'Authorized',
                    id: decoded.aud,
                    role: 'Dentist',
                })
            );
        } else {
            console.log('Unauthorized');
            client.publish(
                authenticationResponseTopic,
                JSON.stringify({ status: 'Unauthorized' })
            );
        }
    } catch (error) {
        console.log(error instanceof Error ? error.message : error);
        client.publish(
            authenticationResponseTopic,
            JSON.stringify({ status: 'Unauthorized' })
        );
    }
}

export async function signJWT(
    user: DentistJwtSource | UserJwtSource,
    topic?: string
): Promise<string> {
    if (topic === registerDentistTopic || topic === loginDentistTopic) {
        const dentist = user as DentistJwtSource;
        const tokens = {
            email: dentist.email,
            firstName: dentist.firstName,
            lastName: dentist.lastName,
            role: 'Dentist',
        };

        return jwt.sign(tokens, getJwtSecret(), {
            issuer: 'Dentistimo-User-Management',
            audience: dentist.dentistId.toString(),
            expiresIn: 360000,
        });
    }

    const regularUser = user as UserJwtSource;
    const tokens = {
        email: regularUser.email,
        firstName: regularUser.firstName,
        lastName: regularUser.lastName,
        role: 'User',
    };

    return jwt.sign(tokens, getJwtSecret(), {
        issuer: 'Dentistimo-User-Management',
        audience: regularUser.userId.toString(),
        expiresIn: 360000,
    });
}
