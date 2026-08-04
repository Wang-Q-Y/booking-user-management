import mongoose, { HydratedDocument, Model, Schema } from 'mongoose';
import { DentistAccount } from '../types/user';

const dentistSchema = new Schema<DentistAccount>({
    dentistId: { type: Number, required: true },
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true, minlength: 8 },
    officeId: { type: Number, required: true },
    code: { type: String },
});

export type DentistDocument = HydratedDocument<DentistAccount>;

const Dentist: Model<DentistAccount> = mongoose.model<DentistAccount>('dentist', dentistSchema);

export default Dentist;
