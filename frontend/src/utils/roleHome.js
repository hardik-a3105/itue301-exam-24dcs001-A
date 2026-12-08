export const roleHome = (role) => role === 'admin' ? '/admin' : role === 'agent' ? '/agent' : '/my-parcels';
