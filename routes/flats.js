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

// Tenant history per flat
router.get('/flatHistory/:id', flatsController.showTenantHistory);
// Partial HTML endpoint for modal popup
router.get('/flatHistoryPartial/:id', flatsController.showTenantHistoryPartial);

// Recent tenant histories across society
router.get('/tenantHistories', flatsController.recentTenantHistories);
// Partial list for modal on home page
router.get('/tenantHistoriesPartial', flatsController.recentTenantHistoriesPartial);
// Edit history partial
router.get('/tenantHistory/edit/:id', flatsController.showEditTenantHistoryPartial);
// Update history
router.post('/tenantHistory/edit/:id', flatsController.updateTenantHistory);
// Delete history
router.post('/tenantHistory/delete/:id', flatsController.deleteTenantHistory);

// Audits for a particular flat
router.get('/tenantHistoryAudits/:tower/:flat', flatsController.tenantHistoryAuditsForFlat);
// Debug endpoint for admins — returns count and latest entry
router.get('/tenantHistoryDebug', flatsController.tenantHistoryDebug);
// Admin-only seed helper: create one tenant history for selected flat id (creates table entry)
router.post('/tenantHistory/seed/:id', flatsController.seedTenantHistoryForFlat);
// Restore soft-deleted history
router.post('/tenantHistory/restore/:id', flatsController.restoreTenantHistory);

module.exports = router;
