import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/omni';

async function createAdmin() {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    console.log('Connected.');

    // Dynamically load models
    const { User } = await import('./models/User');
    const { CompanySettings } = await import('./models/CompanySettings');

    // Check if admin already exists
    const existing = await User.findOne({ email: 'admin@example.com' });
    if (existing) {
        console.log('Admin user already exists!');
        console.log('Email: admin@example.com | Password: admin123');
        await mongoose.disconnect();
        process.exit(0);
    }

    const bcrypt = await import('bcrypt');
    const hashedPassword = await bcrypt.hash('admin123', 12);

    await User.create({
        name: 'Admin User',
        email: 'admin@example.com',
        phone: '9876543210',
        password: hashedPassword,
        role: 'Admin',
        isActive: true
    });

    // Create default company settings if not exists
    const settingsCount = await CompanySettings.countDocuments();
    if (settingsCount === 0) {
        await CompanySettings.create({
            companyName: 'OMNI',
            gstin: '',
            address: { line1: '', city: '', state: '', pincode: '' },
        });
        console.log('Default company settings created.');
    }

    console.log('Admin user created successfully!');
    console.log('Email: admin@example.com | Password: admin123');

    await mongoose.disconnect();
    process.exit(0);
}

createAdmin().catch((err) => {
    console.error(err);
    process.exit(1);
});
