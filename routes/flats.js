const express = require('express');
const router = express.Router();
const flatsController = require('../controllers/flatsController');

// List flats
router.get('/flats', flatsController.listFlats);

// Add flat
router.get('/addFlat', flatsController.showAddForm);
router.post('/addFlat', flatsController.createFlat);

// Edit flat
router.get('/editFlat/:id', flatsController.showEditForm);
router.post('/editFlat/:id', flatsController.updateFlat);

// Delete flat
router.get('/deleteFlat/:id', flatsController.deleteFlat);

// API endoint for duplicate check
router.get('/checkFlat', flatsController.checkFlat);

module.exports = router;
