import { Request, Response } from 'express';
import { Expense } from '../models/Expense';
import { AppError } from '../middleware/error';

export const listExpenses = async (req: Request, res: Response): Promise<void> => {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const category = req.query.category as string;
    const startDate = req.query.startDate as string;
    const endDate = req.query.endDate as string;

    const query: any = {};
    if (category) query.category = category;
    if (startDate || endDate) {
        query.date = {};
        if (startDate) query.date.$gte = new Date(startDate);
        if (endDate) query.date.$lte = new Date(endDate);
    }

    const [expenses, total] = await Promise.all([
        Expense.find(query).populate('userId', 'name').skip((page - 1) * limit).limit(limit).sort({ date: -1 }),
        Expense.countDocuments(query),
    ]);

    // Monthly summary
    const monthlySummary = await Expense.aggregate([
        { $match: query },
        { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);

    res.json({
        success: true, message: 'Expenses fetched',
        data: { expenses, total, page, pages: Math.ceil(total / limit), monthlySummary },
        errors: null,
    });
};

export const createExpense = async (req: Request, res: Response): Promise<void> => {
    const expense = await Expense.create({ ...req.body, userId: req.user!.userId });
    res.status(201).json({ success: true, message: 'Expense created', data: { expense }, errors: null });
};

export const updateExpense = async (req: Request, res: Response): Promise<void> => {
    const expense = await Expense.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!expense) throw new AppError('Expense not found', 404);
    res.json({ success: true, message: 'Expense updated', data: { expense }, errors: null });
};

export const deleteExpense = async (req: Request, res: Response): Promise<void> => {
    const expense = await Expense.findByIdAndDelete(req.params.id);
    if (!expense) throw new AppError('Expense not found', 404);
    res.json({ success: true, message: 'Expense deleted', data: null, errors: null });
};
