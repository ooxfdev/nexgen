import type{Permission}from'./types';export const hasPermission=(granted:readonly Permission[],required:Permission)=>granted.includes(required);
