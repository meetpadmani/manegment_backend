import { Request, Response } from 'express';
import { CompanySettings } from '../models/CompanySettings';
import { AuditLog } from '../models/AuditLog';
import { AppError } from '../middleware/error';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Upload config for logo
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        const dir = path.join(process.cwd(), 'uploads');
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
    },
    filename: (_req, file, cb) => {
        cb(null, `logo-${Date.now()}${path.extname(file.originalname)}`);
    },
});

export const uploadLogo = multer({
    storage, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: (_req, file, cb) => {
        const allowed = ['.jpg', '.jpeg', '.png', '.svg', '.webp'];
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, allowed.includes(ext));
    }
}).single('logo');

export const getSettings = async (req: Request, res: Response): Promise<void> => {
    const tenantId = req.tenant?.id;

    // Super admin without tenant context — return empty settings gracefully
    if (!tenantId) {
        res.json({ success: true, message: 'Settings fetched', data: { settings: null }, errors: null });
        return;
    }

    let settings = await CompanySettings.findOne({ tenantId });
    if (!settings) {
        settings = await CompanySettings.create({
            companyName: 'My Business',
            gstin: '24XXXXX0000X0XX',
            stateCode: '24',
            tenantId,
        });
    }
    res.json({ success: true, message: 'Settings fetched', data: { settings }, errors: null });
};

export const updateSettings = async (req: Request, res: Response): Promise<void> => {
    const tenantId = req.tenant?.id;
    if (!tenantId) {
        res.status(403).json({ success: false, message: 'Tenant context missing', data: null, errors: null });
        return;
    }

    let settings = await CompanySettings.findOne({ tenantId });
    if (!settings) {
        settings = await CompanySettings.create({ ...req.body, tenantId });
    } else {
        Object.assign(settings, req.body);
        await settings.save();
    }

    // Handle logo upload
    if (req.file) {
        settings.logo = `/uploads/${req.file.filename}`;
        await settings.save();
    }

    res.json({ success: true, message: 'Settings updated', data: { settings }, errors: null });
};

export const getAuditLogs = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const resource = req.query.resource as string;
    const userId = req.query.userId as string;

    const query: any = {};
    if (resource) query.resource = resource;
    if (userId) query.userId = userId;

    const [logs, total] = await Promise.all([
        AuditLog.find(query).populate('userId', 'name email').skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
        AuditLog.countDocuments(query),
    ]);

    res.json({ success: true, message: 'Audit logs fetched', data: { logs, total, page, pages: Math.ceil(total / limit) }, errors: null });
};
