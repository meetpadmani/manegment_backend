import { Request, Response } from 'express';
import { Notification } from '../models/Notification';

export const listNotifications = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const unreadOnly = req.query.unreadOnly === 'true';

    const query: any = {
        $or: [{ userId: req.user!.userId }, { userId: null }],
    };
    if (unreadOnly) query.isRead = false;

    const [notifications, total, unreadCount] = await Promise.all([
        Notification.find(query).skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
        Notification.countDocuments(query),
        Notification.countDocuments({ ...query, isRead: false }),
    ]);

    res.json({
        success: true, message: 'Notifications fetched',
        data: { notifications, total, unreadCount, page, pages: Math.ceil(total / limit) },
        errors: null,
    });
};

export const markAsRead = async (req: Request, res: Response): Promise<void> => {
    await Notification.findByIdAndUpdate(req.params.id, { isRead: true });
    res.json({ success: true, message: 'Marked as read', data: null, errors: null });
};

export const markAllAsRead = async (req: Request, res: Response): Promise<void> => {
    await Notification.updateMany(
        { $or: [{ userId: req.user!.userId }, { userId: null }], isRead: false },
        { isRead: true }
    );
    res.json({ success: true, message: 'All marked as read', data: null, errors: null });
};
