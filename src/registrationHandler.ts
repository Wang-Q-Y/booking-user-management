import bcrypt from 'bcrypt';
import validator from 'email-validator';
import { MqttClient } from 'mqtt';
import { findUserByEmail } from './helpers/findUser';
import { generateUniqueUserId } from './helpers/generateId';
import { getUserInfo } from './helpers/getUserInfo';
import { signJWT } from './helpers/JWTHandler';
import Dentist from './models/dentist';
import User from './models/user';
import { RegistrationPayload } from './types/user';

const registerErrorTopic = 'dentistimo/register/error';
const sendDentistTopic = 'dentistimo/add-dentist';
const registerUserTopic = 'dentistimo/register/user';
const registerDentistTopic = 'dentistimo/register/dentist';

export async function registerUser(
    client: MqttClient,
    topic: string,
    payload: Buffer
): Promise<void> {
    try {
        const userInfo = getUserInfo<RegistrationPayload>(payload);
        if (!userInfo) throw new Error('Invalid JSON');

        const {
            firstName,
            lastName,
            email,
            password,
            passwordCheck,
            requestId,
        } = userInfo;
        let officeId: number | undefined;

        if (topic === registerDentistTopic) {
            officeId = userInfo.officeId;

            if (!officeId) {
                const error = new Error('Office is required');
                client.publish(`${registerErrorTopic}/${requestId}`, error.message);
                throw error;
            }
        }

        if (!firstName || !lastName || !email || !password || !passwordCheck) {
            const error = new Error('All fields are required');
            client.publish(`${registerErrorTopic}/${requestId}`, error.message);
            throw error;
        }

        if (!validator.validate(email)) {
            const error = new Error('Invalid email address');
            client.publish(`${registerErrorTopic}/${requestId}`, error.message);
            throw error;
        }

        if (password !== passwordCheck) {
            const error = new Error('Passwords do not match');
            client.publish(`${registerErrorTopic}/${requestId}`, error.message);
            throw error;
        }

        if (password.length < 8) {
            const error = new Error('Password must be longer than 8 characters long');
            client.publish(`${registerErrorTopic}/${requestId}`, error.message);
            throw error;
        }

        const existingUser = await findUserByEmail(topic, email);
        if (existingUser) {
            const error = new Error('Email is already in use');
            client.publish(`${registerErrorTopic}/${requestId}`, error.message);
            throw error;
        }

        const salt = await bcrypt.genSalt();
        const passwordHash = await bcrypt.hash(password, salt);

        if (topic === registerDentistTopic) {
            const dentistId = await generateUniqueUserId(10, true);
            const newUser = new Dentist({
                dentistId,
                firstName,
                lastName,
                email,
                password: passwordHash,
                officeId,
            });
            const savedUser = await newUser.save();
            const token = await signJWT(newUser.toObject(), topic);

            client.publish(
                sendDentistTopic,
                JSON.stringify({
                    officeId: savedUser.officeId,
                    dentistId: savedUser.dentistId,
                })
            );
            client.publish(
                `${registerDentistTopic}/${requestId}`,
                JSON.stringify({
                    status: 'success',
                    firstName: savedUser.firstName,
                    lastName: savedUser.lastName,
                    email: savedUser.email,
                    officeId: savedUser.officeId,
                    idToken: token,
                })
            );
        } else {
            const userId = await generateUniqueUserId(10, false);
            const newUser = new User({
                userId,
                firstName,
                lastName,
                email,
                password: passwordHash,
            });
            const savedUser = await newUser.save();
            const token = await signJWT(newUser.toObject(), topic);

            client.publish(
                `${registerUserTopic}/${requestId}`,
                JSON.stringify({
                    status: 'success',
                    firstName: savedUser.firstName,
                    lastName: savedUser.lastName,
                    email: savedUser.email,
                    idToken: token,
                })
            );
        }
    } catch (error) {
        console.error(
            '[register error]',
            error instanceof Error ? error.message : error
        );
    }
}
