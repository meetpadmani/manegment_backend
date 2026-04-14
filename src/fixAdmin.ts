import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import dns from 'dns';

dns.setServers(['8.8.8.8', '8.8.4.4']);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/omni';

async function fixAdminRole() {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB.');

    const { User } = await import('./models/User');

    const result = await User.updateOne(
        { email: 'admin@example.com' },
        { $set: { role: 'Admin' } }
    );

    console.log('Updated user role to Admin:', result.modifiedCount > 0 ? 'Success' : 'User not found or already admin');

    await mongoose.disconnect();
    process.exit(0);
}

fixAdminRole().catch((err) => {
    console.error(err);
    process.exit(1);
});
