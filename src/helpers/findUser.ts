import Dentist from '../models/dentist';
import User from '../models/user';

const registerDentistTopic = 'dentistimo/register/dentist';
const loginDentistTopic = 'dentistimo/login/dentist';
const resetPasswordDentistTopic = 'dentistimo/reset-password/dentist';
const sendEmailCodeDentistTopic = 'dentistimo/send-email-code/dentist';

export async function findUserById(userId: string | number, role: string) {
    if (role === 'User') {
        return User.findOne({ userId });
    }

    return Dentist.findOne({ dentistId: userId });
}

export async function findUserByEmail(topic: string, email: string) {
    if (
        topic === registerDentistTopic ||
        topic === loginDentistTopic ||
        topic === resetPasswordDentistTopic ||
        topic === sendEmailCodeDentistTopic
    ) {
        return Dentist.findOne({ email });
    }

    return User.findOne({ email });
}
