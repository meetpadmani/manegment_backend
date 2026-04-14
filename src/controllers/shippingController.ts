import { Request, Response } from 'express';
import { Order } from '../models/Order';
import { AppError } from '../middleware/error';
import { createShipment, getTracking } from '../services/shiprocketService';
import { paiseToRupees } from '../utils/numberToWords';

export const createShipmentFromOrder = async (req: Request, res: Response): Promise<void> => {
    const order = await Order.findById(req.params.orderId).populate('customerId');
    if (!order) throw new AppError('Order not found', 404);

    const customer = order.customerId as any;
    const { weight, length, breadth, height } = req.body;

    const result = await createShipment({
        orderNumber: order.orderNumber,
        orderDate: new Date(order.createdAt).toISOString().split('T')[0],
        customerName: customer.name,
        phone: customer.phone,
        address: customer.shippingAddress?.line1 || customer.billingAddress?.line1 || '',
        city: customer.shippingAddress?.city || customer.billingAddress?.city || '',
        state: customer.shippingAddress?.state || customer.billingAddress?.state || '',
        pincode: customer.shippingAddress?.pincode || customer.billingAddress?.pincode || '',
        items: order.items.map((item) => ({
            name: item.name,
            sku: item.sku,
            units: item.quantity,
            sellingPrice: paiseToRupees(item.unitPrice),
        })),
        paymentMethod: order.paymentStatus === 'Paid' ? 'Prepaid' : 'COD',
        subTotal: paiseToRupees(order.totalAmount),
        weight: weight || 0.5,
        length: length || 10,
        breadth: breadth || 10,
        height: height || 10,
    });

    if (!result) throw new AppError('Failed to create shipment on Shiprocket', 500);

    order.shippingDetails.shipmentId = result.shipmentId;
    await order.save();

    res.json({ success: true, message: 'Shipment created', data: { shipment: result }, errors: null });
};

export const trackShipment = async (req: Request, res: Response): Promise<void> => {
    const { awbNumber } = req.params;
    const tracking = await getTracking(awbNumber);

    if (!tracking) {
        res.json({ success: true, message: 'No tracking data available', data: null, errors: null });
        return;
    }

    res.json({ success: true, message: 'Tracking fetched', data: { tracking }, errors: null });
};
