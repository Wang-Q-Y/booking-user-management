import mongoose, { HydratedDocument, Model, Schema } from 'mongoose';
import { UserAccount } from '../types/user';

const userSchema = new Schema<UserAccount>({
    userId: { type: Number, required: true },
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true, minlength: 8 },
    code: { type: String },
});

export type UserDocument = HydratedDocument<UserAccount>;

const User: Model<UserAccount> = mongoose.model<UserAccount>('user', userSchema);

export default User;
