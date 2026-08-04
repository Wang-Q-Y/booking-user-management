import Dentist from '../models/dentist';
import User from '../models/user';

// This approach can become slow when many users register at the same time or when many IDs already exist.
export async function generateUniqueUserId(
    length: number,
    isDentist: boolean
): Promise<number> {
    const id =
        Math.floor(
            Math.random() *
                (Math.pow(10, length) - Math.pow(10, length - 1))
        ) + Math.pow(10, length - 1);

    const result = isDentist
        ? await Dentist.findOne({ dentistId: id })
        : await User.findOne({ userId: id });

    if (result) {
        console.log('ID generation error: ' + id + 'At object: ' + result);
        return generateUniqueUserId(length, isDentist);
    }

    return id;
}
