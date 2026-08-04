import bcrypt from 'bcrypt';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { MqttClient } from 'mqtt';
import { findUserById } from './helpers/findUser';
import { getUserInfo } from './helpers/getUserInfo';
import Dentist from './models/dentist';
import User from './models/user';
import { ModifyUserPayload } from './types/user';

const modifyUserErrorTopic = 'dentistimo/modify-user/error';
const modifyUserTopic = 'dentistimo/modify-user';

function getJwtSecret(): string {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET is not defined');
    }

    return process.env.JWT_SECRET;
}

export async function modifyUser(
    client: MqttClient,
    topic: string,
    payload: Buffer
): Promise<void> {
    let user;

    try {
        const userInfo = getUserInfo<ModifyUserPayload>(payload);
        if (!userInfo) throw new Error('Invalid JSON');

        const {
            idToken,
            oldPassword,
            newPassword,
            firstName,
            lastName,
            email,
            officeId,
        } = userInfo;

        if (!idToken) {
            const error = new Error('idToken is required');
            client.publish(`${modifyUserErrorTopic}/${idToken}`, error.message);
            throw error;
        }

        const { decoded, userId } = await verifyIdToken(idToken);
        user = await findUserById(userId, decoded.role as string);

        if (!user) {
            const error = new Error('User not found');
            client.publish(`${modifyUserErrorTopic}/${idToken}`, error.message);
            throw error;
        }

        if (newPassword && newPassword.length < 8) {
            const error = new Error('Password must be longer than 8 characters');
            client.publish(`${modifyUserErrorTopic}/${idToken}`, error.message);
            throw error;
        }

        const isMatch = await comparePasswords(user.password, oldPassword);
        if (!isMatch) {
            const error = new Error('Password is incorrect');
            client.publish(`${modifyUserErrorTopic}/${idToken}`, error.message);
            throw error;
        }

        let newPasswordHash: string | undefined;
        if (newPassword) {
            const salt = await bcrypt.genSalt();
            newPasswordHash = await bcrypt.hash(newPassword, salt);
        }

        const options = { new: true };
        const updateResult =
            decoded.role === 'User'
                ? await User.findOneAndUpdate(
                      { userId },
                      { firstName, lastName, email, password: newPasswordHash },
                      options
                  )
                : await Dentist.findOneAndUpdate(
                      { dentistId: userId },
                      {
                          firstName,
                          lastName,
                          email,
                          password: newPasswordHash,
                          officeId,
                      },
                      options
                  );

        await updateResult!.save();

        if (!updateResult) {
            const error = new Error('Failed to update user');
            client.publish(
                `${modifyUserErrorTopic}/${idToken}`,
                JSON.stringify({
                    updateStatus: 'Update failed',
                    error: error.message,
                })
            );
            throw error;
        }

        client.publish(
            `${modifyUserTopic}/${idToken}`,
            JSON.stringify({
                updateStatus: 'Update successful',
                firstName: updateResult.firstName,
                lastName: updateResult.lastName,
                email: updateResult.email,
                officeId:
                    'officeId' in updateResult
                        ? updateResult.officeId
                        : undefined,
            })
        );
    } catch (error) {
        console.error('[modifyUser]', error);
    }
}

async function verifyIdToken(
    idToken: string
): Promise<{ decoded: JwtPayload; userId: string }> {
    try {
        const decoded = jwt.verify(idToken, getJwtSecret()) as JwtPayload;
        const audience = Array.isArray(decoded.aud) ? decoded.aud[0] : decoded.aud;

        if (!audience) {
            throw new Error('Invalid idToken');
        }

        return { decoded, userId: audience };
    } catch (error) {
        throw new Error('Invalid idToken');
    }
}

async function comparePasswords(hash: string, password: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
}
