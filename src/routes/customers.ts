import { Router } from 'express';
import { listCustomers, getCustomer, createCustomer, updateCustomer, deleteCustomer, lookupGstinDetails, getCustomerLedger, getCustomerOrders, getCustomerStatement } from '../controllers/customerController';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/', listCustomers);
router.get('/gstin/:gstin', lookupGstinDetails);
router.get('/:id', getCustomer);
router.get('/:id/ledger', getCustomerLedger);
router.get('/:id/orders', getCustomerOrders);
router.get('/:id/statement', getCustomerStatement);
router.post('/', createCustomer);
router.put('/:id', updateCustomer);
router.delete('/:id', deleteCustomer);

export default router;
