import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import { env } from './config/env';

// Models
import { User } from './models/User';
import { CompanySettings } from './models/CompanySettings';
import { Product } from './models/Product';
import { Supplier } from './models/Supplier';
import { Customer } from './models/Customer';

dotenv.config();

const MONGO_URI = env.MONGODB_URI;

async function seed() {
    console.log('Connecting to MongoDB...');
    await mongoose.connect(MONGO_URI);
    console.log('Connected.');

    console.log('Clearing database...');
    if (!mongoose.connection.db) throw new Error('Database connection failed');
    await mongoose.connection.db.dropDatabase();

    console.log('Creating Admin User...');
    const hashedPassword = await bcrypt.hash('admin123', 12);
    const admin = await User.create({
        name: 'Admin User',
        email: 'admin@example.com',
        phone: '9876543210',
        password: hashedPassword,
        role: 'Admin',
        isActive: true
    });

    console.log('Creating Company Settings...');
    await CompanySettings.create({
        companyName: 'BizTech Solutions Pvt Ltd',
        gstin: '27AADCB2230M1Z2',
        address: {
            line1: '123 Business Hub, MG Road',
            city: 'Mumbai',
            state: 'Maharashtra',
            stateCode: '27',
            pincode: '400001'
        },
        upiId: 'biztech@sbi',
        bankName: 'State Bank of India',
        accountNumber: '332211004455',
        ifsc: 'SBIN0000123'
    });

    console.log('Creating Suppliers...');
    const supplier1 = await Supplier.create({
        name: 'Mega Electronics Distributors',
        phone: '9988776655',
        email: 'sales@megaelec.in',
        gstin: '27AABCM1234N1Z1',
        address: 'Andheri East, Mumbai'
    });

    console.log('Creating Products...');
    await Product.create([
        {
            name: 'Wireless Mouse Pro',
            sku: 'WM-PRO-01',
            hsnCode: '84716060',
            category: 'Electronics',
            costPrice: 90000, // 900.00
            sellingPrice: 150000, // 1500.00
            gstPercent: 18,
            unit: 'pcs',
            currentStock: 50,
            reorderPoint: 10,
            supplierId: supplier1._id
        },
        {
            name: 'Mechanical Keyboard Blue Switch',
            sku: 'MK-BS-02',
            hsnCode: '84716060',
            category: 'Electronics',
            costPrice: 250000,
            sellingPrice: 420000,
            gstPercent: 18,
            unit: 'pcs',
            currentStock: 25,
            reorderPoint: 5,
            supplierId: supplier1._id
        },
        {
            name: '24-inch IPS Monitor',
            sku: 'MON-24-IPS',
            hsnCode: '85285200',
            category: 'Displays',
            costPrice: 850000,
            sellingPrice: 1150000,
            gstPercent: 28,
            unit: 'pcs',
            currentStock: 15,
            reorderPoint: 3,
            supplierId: supplier1._id
        }
    ]);

    console.log('Creating Customers...');
    await Customer.create([
        {
            name: 'Ramesh Patel',
            phone: '9123456780',
            email: 'ramesh@email.com',
            type: 'B2C',
            billingAddress: {
                line1: 'Flat 101, Om Sai Appt',
                city: 'Mumbai',
                state: 'Maharashtra',
                stateCode: '27',
                pincode: '400002'
            }
        },
        {
            name: 'Infosight Tech',
            businessName: 'Infosight Tech Solutions',
            phone: '9876543211',
            email: 'accounts@infosight.in',
            gstin: '29ABCDE1234F2Z5',
            type: 'B2B',
            billingAddress: {
                line1: 'Tech Park, Whitefield',
                city: 'Bengaluru',
                state: 'Karnataka',
                stateCode: '29',
                pincode: '560066'
            }
        }
    ]);

    console.log('Database seeded successfully!');
    console.log(`Admin Email: ${admin.email} | Password: admin123`);

    await mongoose.disconnect();
    process.exit(0);
}

seed().catch((err) => {
    console.error(err);
    process.exit(1);
});
