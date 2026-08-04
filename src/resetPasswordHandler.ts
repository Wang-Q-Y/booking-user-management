import bcrypt from 'bcrypt';
import { MqttClient } from 'mqtt';
import { Transporter } from 'nodemailer';
import { sendEmail } from './helpers/email';
import { findUserByEmail } from './helpers/findUser';
import { getUserInfo } from './helpers/getUserInfo';
import Dentist from './models/dentist';
import User from './models/user';
import { EmailCodePayload, ResetPasswordPayload } from './types/user';

const resetPasswordErrorTopic = 'dentistimo/reset-password/error';
const sendEmailCodeErrorTopic = 'dentistimo/send-email-code/error';
const resetPasswordDentistTopic = 'dentistimo/reset-password/dentist';
const resetPasswordUserTopic = 'dentistimo/reset-password/user';
const sendEmailCodeDentistTopic = 'dentistimo/send-email-code/dentist';
const sendEmailCodeUserTopic = 'dentistimo/send-email-code/user';

export async function resetPassword(
    client: MqttClient,
    topic: string,
    payload: Buffer
): Promise<void> {
    try {
        const userInfo = getUserInfo<ResetPasswordPayload>(payload);
        if (!userInfo) throw new Error('Invalid JSON');

        const { newPassword, email, userCode, requestId } = userInfo;
        const user = await findUserByEmail(topic, email);

        if (!user) {
            const error = new Error('Invalid email');
            client.publish(`${resetPasswordErrorTopic}/${requestId}`, error.message);
            throw error;
        }

        if (user.code !== userCode) {
            client.publish(`${resetPasswordErrorTopic}/${requestId}`, 'Invalid code');
            return;
        }

        if (newPassword.length < 8) {
            client.publish(
                `${resetPasswordErrorTopic}/${requestId}`,
                'Password must be longer than 8 characters long'
            );
            return;
        }

        const salt = await bcrypt.genSalt();
        const passwordHash = await bcrypt.hash(newPassword, salt);

        let updateResult;
        if (topic === resetPasswordDentistTopic) {
            updateResult = await Dentist.findOneAndUpdate(
                { email },
                { password: passwordHash }
            );
        } else if (topic === resetPasswordUserTopic) {
            updateResult = await User.findOneAndUpdate(
                { email },
                { password: passwordHash },
                { new: true, upsert: true }
            );
        }

        if (!updateResult) {
            client.publish(`${resetPasswordErrorTopic}/${requestId}`, 'Reset failed');
            return;
        }

        user.code = undefined;
        void user.save();

        if (topic === resetPasswordDentistTopic) {
            client.publish(
                `${resetPasswordDentistTopic}/${requestId}`,
                'Reset successful'
            );
        } else if (topic === resetPasswordUserTopic) {
            client.publish(
                `${resetPasswordUserTopic}/${requestId}`,
                '{"status": "reset successful"}'
            );
        }
    } catch (error) {
        console.error('[resetPassword]', error);
    }
}

export async function sendEmailCode(
    client: MqttClient,
    transporter: Transporter,
    topic: string,
    payload: Buffer
): Promise<void> {
    let requestId: string | undefined;

    try {
        const userInfo = getUserInfo<EmailCodePayload>(payload);
        if (!userInfo) throw new Error('Invalid JSON');

        const { email } = userInfo;
        requestId = userInfo.requestId;
        const user = await findUserByEmail(topic, email);

        if (!user) {
            const responseTopic =
                topic === sendEmailCodeDentistTopic
                    ? sendEmailCodeDentistTopic
                    : sendEmailCodeUserTopic;

            client.publish(
                `${responseTopic}/${requestId}`,
                'An email has been sent if there is an account associated with that email'
            );
            return;
        }

        let code = '';
        for (let i = 0; i < 6; i++) {
            code += Math.floor(Math.random() * 10);
        }
        console.log('Code is: ' + code);

        void sendEmail(
            transporter,
            email,
            'Reset password',
            'Heres the code for resetting your password:' + code
        );

        if (topic === sendEmailCodeDentistTopic) {
            await Dentist.updateOne({ email }, { code }, { upsert: true });
            client.publish(
                `${sendEmailCodeDentistTopic}/${requestId}`,
                'An email has been sent if there is an account associated with that email'
            );
        } else {
            await User.updateOne({ email }, { code }, { upsert: true });
            client.publish(
                `${sendEmailCodeUserTopic}/${requestId}`,
                'An email has been sent if there is an account associated with that email'
            );
        }
    } catch (error) {
        console.error('[Send code]', error);
        client.publish(
            `${sendEmailCodeErrorTopic}/${requestId}`,
            error instanceof Error ? error.message : String(error)
        );
    }
}
