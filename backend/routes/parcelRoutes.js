const router = require('express').Router();
const ctrl = require('../controllers/parcelController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const validateParcel = require('../middleware/validateParcel');

// public tracking (declared before the /:id routes)
router.get('/track/:trackingId', ctrl.trackParcel);

// customer
router.post('/', authGuard, authorize('customer'), validateParcel, ctrl.createParcel);
router.get('/my', authGuard, authorize('customer'), ctrl.getMyParcels);
router.patch('/:id/cancel', authGuard, authorize('customer'), ctrl.cancelParcel); // + ownership check (403)

// agent
router.get('/', authGuard, authorize('agent', 'admin'), ctrl.getAllParcels);
router.patch('/:id/status', authGuard, authorize('agent'), ctrl.updateStatus);

module.exports = router;
