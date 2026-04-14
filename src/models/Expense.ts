import mongoose, { Schema, Document } from 'mongoose';

export interface IExpense extends Document {
    amount: number; // paise
    category: 'rent' | 'utilities' | 'salary' | 'logistics' | 'other';
    date: Date;
    gstAmount: number; // paise
    notes: string;
    userId: mongoose.Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
    tenantId: mongoose.Types.ObjectId;
}

const expenseSchema = new Schema<IExpense>(
    {
        amount: { type: Number, required: true, min: 0 },
        category: {
            type: String,
            enum: ['rent', 'utilities', 'salary', 'logistics', 'other'],
            required: true,
        },
        date: { type: Date, required: true },
        gstAmount: { type: Number, default: 0, min: 0 },
        notes: { type: String, default: '' },
        tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    },
    { timestamps: true }
);

expenseSchema.index({ date: -1, tenantId: 1 });
expenseSchema.index({ category: 1, tenantId: 1 });

export const Expense = mongoose.model<IExpense>('Expense', expenseSchema);
