import mongoose from 'mongoose';
import { env } from './env';
import { tenantPlugin } from '../middleware/tenantPlugin';

// Apply multi-tenancy plugin globally
mongoose.plugin(tenantPlugin);

export const connectDB = async (): Promise<void> => {
    try {
        const conn = await mongoose.connect(env.MONGODB_URI!); // use env.MONGODB_URI
        console.log(`MongoDB Connected: ${conn.connection.host}`);
    } catch (error) {
        console.error('MongoDB connection error:', error);
        process.exit(1);
    }
};

mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected. Attempting to reconnect...');
});

mongoose.connection.on('error', (err) => {
    console.error('MongoDB error:', err);
});
