import { Request, Response } from 'express';
import { User } from '../models/User';
import { AppError } from '../middleware/error';

export const listUsers = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const search = req.query.search as string;

    const query: any = {};
    if (search) {
        query.$or = [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
        ];
    }

    const [users, total] = await Promise.all([
        User.find(query).skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
        User.countDocuments(query),
    ]);

    res.json({
        success: true,
        message: 'Users fetched',
        data: { users, total, page, pages: Math.ceil(total / limit) },
        errors: null,
    });
};

export const getUser = async (req: Request, res: Response): Promise<void> => {
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError('User not found', 404);

    res.json({ success: true, message: 'User fetched', data: { user }, errors: null });
};

export const updateUser = async (req: Request, res: Response): Promise<void> => {
    const { name, phone, role, isActive } = req.body;

    const user = await User.findById(req.params.id);
    if (!user) throw new AppError('User not found', 404);

    if (name) user.name = name;
    if (phone) user.phone = phone;
    if (role) user.role = role;
    if (isActive !== undefined) user.isActive = isActive;

    await user.save();

    res.json({ success: true, message: 'User updated', data: { user }, errors: null });
};

export const deleteUser = async (req: Request, res: Response): Promise<void> => {
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError('User not found', 404);

    // Soft delete
    user.isActive = false;
    await user.save();

    res.json({ success: true, message: 'User deactivated', data: null, errors: null });
};
