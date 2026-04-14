import { AsyncLocalStorage } from 'async_hooks';

export const tenantContext = new AsyncLocalStorage<{
    tenantId?: string;
    superAdmin?: boolean;
}>();

export const getTenantId = () => tenantContext.getStore()?.tenantId;
export const isSuperAdmin = () => tenantContext.getStore()?.superAdmin === true;
