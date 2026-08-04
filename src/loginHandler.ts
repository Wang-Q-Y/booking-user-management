import bcrypt from 'bcrypt';
import { MqttClient } from 'mqtt';
import { findUserByEmail } from './helpers/findUser';
import { getUserInfo } from './helpers/getUserInfo';
import { signJWT } from './helpers/JWTHandler';
import { LoginPayload } from './types/user';

const loginErrorTopic = 'dentistimo/login/error';
const loginUserTopic = 'dentistimo/login/user';
const loginDentistTopic = 'dentistimo/login/dentist';

export async function login(
    client: MqttClient,
    topic: string,
    payload: Buffer
): Promise<void> {
    let user;

    try {
        const userInfo = getUserInfo<LoginPayload>(payload);
        if (!userInfo) throw new Error('Invalid JSON');

        const { email, password, requestId } = userInfo;

        if (!email || !password) {
            const error = new Error('All fields are required');
            client.publish(`${loginErrorTopic}/${requestId}`, error.message);
            throw error;
        }

        if (topic === loginUserTopic) {
            user = await findUserByEmail(topic, email);
            if (!user) {
                const error = new Error('User name or password incorrect');
                client.publish(`${loginErrorTopic}/${requestId}`, error.message);
                throw error;
            }

            const isMatch = await bcrypt.compare(password, user.password);
            if (!isMatch) {
                const error = new Error('User name or password incorrect');
                client.publish(`${loginErrorTopic}/${requestId}`, error.message);
                throw error;
            }

            const token = await signJWT(user.toObject());

            client.publish(
                `${loginUserTopic}/${requestId}`,
                JSON.stringify({
                    idToken: token,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    email: user.email,
                    userId: 'userId' in user ? user.userId : undefined,
                })
            );
        } else if (topic === loginDentistTopic) {
            user = await findUserByEmail(topic, email);
            if (!user) {
                const error = new Error('User name or password incorrect');
                client.publish(`${loginErrorTopic}/${requestId}`, error.message);
                throw error;
            }

            const isMatch = await bcrypt.compare(password, user.password);
            if (!isMatch) {
                const error = new Error('User name or password incorrect');
                client.publish(`${loginErrorTopic}/${requestId}`, error.message);
                throw error;
            }

            const token = await signJWT(user.toObject(), topic);

            client.publish(
                `${loginDentistTopic}/${requestId}`,
                JSON.stringify({
                    idToken: token,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    email: user.email,
                    officeId: 'officeId' in user ? user.officeId : undefined,
                    dentistId: 'dentistId' in user ? user.dentistId : undefined,
                })
            );
        }
    } catch (error) {
        console.log('[login]', error instanceof Error ? error.message : error);
    }
}
