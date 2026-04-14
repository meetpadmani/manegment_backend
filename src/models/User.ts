import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcrypt';

export interface IUser extends Document {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: 'tenant_admin' | 'tenant_manager' | 'tenant_staff';
    tenantId?: mongoose.Types.ObjectId;
    superAdmin: boolean;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
    {
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        phone: { type: String, required: true, trim: true },
        password: { type: String, required: true, minlength: 6 },
        role: {
            type: String,
            enum: ['tenant_admin', 'tenant_manager', 'tenant_staff'],
            default: 'tenant_staff'
        },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant' },
        superAdmin: { type: Boolean, default: false },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) return next();
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
    return bcrypt.compare(candidatePassword, this.password);
};

userSchema.set('toJSON', {
    transform: (_doc, ret) => {
        delete (ret as any).password;
        return ret;
    },
});

export const User = mongoose.model<IUser>('User', userSchema);
