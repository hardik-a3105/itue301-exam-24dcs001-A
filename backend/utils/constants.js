// Single source of truth for enums and business rules.
const ROLES = ['customer', 'agent', 'admin'];
const SERVICE_TYPES = ['standard', 'express'];
const STATUSES = ['booked', 'in-transit', 'out-for-delivery', 'delivered', 'cancelled'];
// Forward-only delivery flow (cancelled is a terminal side-state, not part of the flow).
const FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

module.exports = { ROLES, SERVICE_TYPES, STATUSES, FLOW };
