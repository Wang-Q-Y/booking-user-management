import 'dotenv/config';
import mongoose from 'mongoose';
import mqtt from 'mqtt';
import nodemailer from 'nodemailer';
import CircuitBreaker from 'opossum';
import { handleVerifyIdTokenRequest } from './helpers/JWTHandler';
import { login } from './loginHandler';
import { modifyUser } from './modifyUserHandler';
import { registerUser } from './registrationHandler';
import { resetPassword, sendEmailCode } from './resetPasswordHandler';

const registerUserTopic = 'dentistimo/register/user';
const registerDentistTopic = 'dentistimo/register/dentist';
const loginUserTopic = 'dentistimo/login/user';
const loginDentistTopic = 'dentistimo/login/dentist';
const modifyUserTopic = 'dentistimo/modify-user';
const resetPasswordDentistTopic = 'dentistimo/reset-password/dentist';
const resetPasswordUserTopic = 'dentistimo/reset-password/user';
const sendEmailCodeDentistTopic = 'dentistimo/send-email-code/dentist';
const sendEmailCodeUserTopic = 'dentistimo/send-email-code/user';
const authenticationTopic = 'dentistimo/authentication';

const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: 465,
    secure: true,
    auth: {
        user: process.env.EMAIL_ADDRESS,
        pass: process.env.EMAIL_PASSWORD,
    },
});

const mongoURI = process.env.MONGODB_URI;
if (!mongoURI) {
    throw new Error('MONGODB_URI is not defined');
}

mongoose.connect(mongoURI).then(
    () => {
        console.log(`Connected to MongoDB with URI: ${mongoURI}`);
    },
    (error: Error) => {
        console.error(`Failed to connect to MongoDB with URI: ${mongoURI}`);
        console.error(error.stack);
        process.exit(1);
    }
);

const clientId = `mqtt_${Math.random().toString(16).slice(3)}`;
const host = 'broker.emqx.io';
const port = '1883';
const connectUrl = `mqtt://${host}:${port}`;
const client = mqtt.connect(connectUrl, {
    clientId,
    clean: true,
    connectTimeout: 4000,
    reconnectPeriod: 1000,
    qos: 2,
} as mqtt.IClientOptions);

const circuitBreaker = new CircuitBreaker(handleRequest, {
    errorThresholdPercentage: 75, // The circuit opens when at least 75% of requests fail.
    resetTimeout: 30000, // The circuit attempts to close again after 30 seconds.
    timeout: 7500, // The request times out after 7.5 seconds.
});

client.on('connect', async () => {
    const topics = [
        registerUserTopic,
        registerDentistTopic,
        loginUserTopic,
        loginDentistTopic,
        modifyUserTopic,
        resetPasswordDentistTopic,
        resetPasswordUserTopic,
        sendEmailCodeDentistTopic,
        sendEmailCodeUserTopic,
        authenticationTopic,
    ];

    const subscriptions = topics.map(
        (topic) =>
            new Promise<void>((resolve, reject) => {
                client.subscribe(topic, { qos: 2 }, (error) => {
                    if (error) {
                        reject(error);
                    } else {
                        console.log(`Subscribed to topic '${topic}'`);
                        resolve();
                    }
                });
            })
    );

    await Promise.all(subscriptions);
    console.log('MQTT connected');
});

circuitBreaker.on('timeout', (error) => {
    console.error('Function execution timed out', error);
});

circuitBreaker.on('halfOpen', () => {
    console.log('Circuit breaker is half open');
});

circuitBreaker.on('open', () => {
    console.log('Circuit breaker is open');
});

client.on('message', async (topic, payload) => {
    await circuitBreaker.fire(topic, payload);
});

async function handleRequest(topic: string, payload: Buffer): Promise<void> {
    console.log(topic);
    console.log(payload.toString());

    switch (topic) {
        case registerDentistTopic:
        case registerUserTopic:
            await registerUser(client, topic, payload);
            break;
        case loginDentistTopic:
        case loginUserTopic:
            void login(client, topic, payload);
            break;
        case modifyUserTopic:
            void modifyUser(client, topic, payload);
            break;
        case resetPasswordDentistTopic:
        case resetPasswordUserTopic:
            void resetPassword(client, topic, payload);
            break;
        case sendEmailCodeUserTopic:
        case sendEmailCodeDentistTopic:
            void sendEmailCode(client, transporter, topic, payload);
            break;
        case authenticationTopic:
            void handleVerifyIdTokenRequest(topic, payload, client);
            break;
        default:
            console.log('Undefined topic');
    }
}

console.log('running...');
