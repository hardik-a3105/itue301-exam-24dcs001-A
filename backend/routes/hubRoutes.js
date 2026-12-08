const router = require('express').Router();
const { getHubs, toggleHub } = require('../controllers/hubController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');

router.get('/', getHubs);
router.patch('/:id', authGuard, authorize('agent', 'admin'), toggleHub);

module.exports = router;
