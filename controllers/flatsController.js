const flatModel = require('../models/flatModel');
const tenantHistoryModel = require('../models/tenantHistoryModel');
const tenantHistoryAuditModel = require('../models/tenantHistoryAuditModel');

async function createTenantHistoryAudit(societyName, towerNumber, flatNumber, historyId, action, payload, performedBy){
  try{
    const aud = new tenantHistoryAuditModel.TenantHistoryAudit({
      societyName,
      towerNumber,
      flatNumber,
      historyId: historyId || null,
      action,
      payload,
      performedBy: performedBy || ''
    });
    await aud.save();
  }catch(e){ console.error('Failed to create tenant history audit', e); }
}

exports.listFlats = async function (req, res) {
  if (req.isAuthenticated() && req.user.validation == 'approved') {
    try {
      const userSocietyName = req.user.societyName;
      const limitOptions = [10, 20, 50, 100];
      let limit = parseInt(req.query.limit, 10) || 10;
      if (!limitOptions.includes(limit)) limit = 10;
      let page = parseInt(req.query.page, 10) || 1;
      if (page < 1) page = 1;

      const total = await flatModel.Flat.countDocuments({ societyName: userSocietyName });
      const totalPages = Math.max(1, Math.ceil(total / limit));
      if (page > totalPages) page = totalPages;

      const flats = await flatModel.Flat.find({ societyName: userSocietyName })
        .sort({ towerNumber: 1, flatNumber: 1 })
        .skip((page - 1) * limit)
        .limit(limit);

      res.render('flats', {
        flats,
        total,
        page,
        limit,
        totalPages,
        limitOptions,
        isAdmin: req.user.isAdmin
      });
    } catch (err) {
      console.error(err);
      res.status(500).send('Server error');
    }
  } else {
    res.redirect('/login');
  }
};

exports.showAddForm = function (req, res) {
  if (req.isAuthenticated() && req.user.isAdmin) {
    res.render('addFlat', { isAdmin: req.user.isAdmin, error: null, formData: null });
  } else {
    res.redirect('/login');
  }
};

exports.createFlat = async function (req, res) {
  if (req.isAuthenticated() && req.user.isAdmin) {
    try {
      // Check duplicate
      const duplicate = await flatModel.Flat.findOne({
        societyName: req.user.societyName,
        towerNumber: req.body.towerNumber,
        flatNumber: req.body.flatNumber
      });

      if (duplicate) {
        return res.render('addFlat', { formData: req.body, error: 'Flat number already exists in this tower.', isAdmin: req.user.isAdmin });
      }

      // If status is tenant, tenant name and tenantFrom must be provided
      if (req.body.status === 'tenant') {
        if (!req.body.tenantName || !req.body.tenantFrom) {
          return res.render('addFlat', { formData: req.body, error: 'Tenant name and tenant start date are required when status is Tenant.', isAdmin: req.user.isAdmin });
        }
      }

      const flatData = {
        societyName: req.user.societyName,
        towerNumber: req.body.towerNumber,
        flatNumber: req.body.flatNumber,
        flatType: req.body.flatType,
        floorNumber: req.body.floorNumber,
        area: parseFloat(req.body.area),
        ownerName: req.body.ownerName,
        ownerContact: req.body.ownerContact,
        tenantName: req.body.tenantName,
        tenantContact: req.body.tenantContact,
        status: req.body.status,
        monthlyRent: parseFloat(req.body.monthlyRent) || 0,
        maintenanceCharges: parseFloat(req.body.maintenanceCharges) || 0,
        amenities: req.body.amenities ? req.body.amenities.split(',').map(a => a.trim()) : [],
        parkingSlot: req.body.parkingSlot,
        notes: req.body.notes
      };

      const flat = new flatModel.Flat(flatData);
      await flat.save();

      // Create tenant history entry if this flat is being added as tenant
      if (req.body.status === 'tenant') {
        const th = new tenantHistoryModel.TenantHistory({
          societyName: req.user.societyName,
          towerNumber: req.body.towerNumber,
          flatNumber: req.body.flatNumber,
          tenantName: req.body.tenantName,
          tenantContact: req.body.tenantContact || '',
          fromDate: new Date(req.body.tenantFrom),
          toDate: null,
          changedBy: req.user && (req.user.email || req.user.name || req.user._id) || ''
        });
        await th.save();
        // Audit
        await createTenantHistoryAudit(req.user.societyName, req.body.towerNumber, req.body.flatNumber, th._id, 'create', th.toObject(), req.user && (req.user.email || req.user.name || req.user._id));
      }

      res.redirect('/flats?notice=' + encodeURIComponent('Flat added successfully'));
    } catch (err) {
      console.error(err);
      res.status(500).send('Server error');
    }
  } else {
    res.redirect('/login');
  }
};

exports.showEditForm = async function (req, res) {
  if (req.isAuthenticated() && req.user.isAdmin) {
    try {
      const flat = await flatModel.Flat.findById(req.params.id);
      if (flat && flat.societyName === req.user.societyName) {
        const tenantHist = await tenantHistoryModel.TenantHistory.findOne({
          societyName: req.user.societyName,
          towerNumber: flat.towerNumber,
          flatNumber: flat.flatNumber,
          toDate: null
        }).sort({ fromDate: -1 });
        const tenantFrom = tenantHist ? (tenantHist.fromDate ? tenantHist.fromDate.toISOString().slice(0,10) : '') : '';
        res.render('editFlat', { flat, isAdmin: req.user.isAdmin, tenantFrom });
      } else {
        console.log(`Flat not found or access denied for ID: ${req.params.id}`);
        res.redirect('/flats');
      }
    } catch (err) {
      console.error(err);
      res.status(500).send('Server error');
    }
  } else {
    res.redirect('/login');
  }
};

exports.showTenantHistory = async function (req, res) {
  if (req.isAuthenticated() && req.user.validation == 'approved') {
    try {
      const flat = await flatModel.Flat.findById(req.params.id);
      if (!flat || flat.societyName !== req.user.societyName) return res.redirect('/flats');
      const histories = await tenantHistoryModel.TenantHistory.find({
        societyName: req.user.societyName,
        towerNumber: flat.towerNumber,
        flatNumber: flat.flatNumber
      }).sort({ fromDate: -1 });
      res.render('tenantHistory', { flat, histories, isAdmin: req.user.isAdmin });
    } catch (err) {
      console.error(err);
      res.status(500).send('Server error');
    }
  } else {
    res.redirect('/login');
  }
};

// Return a partial HTML fragment for modal display (no full layout)
exports.showTenantHistoryPartial = async function (req, res) {
  if (req.isAuthenticated() && req.user.validation == 'approved') {
    try {
      const flat = await flatModel.Flat.findById(req.params.id);
      if (!flat || flat.societyName !== req.user.societyName) return res.status(404).send('Not found');
      const showDeleted = req.query.deleted === '1' || req.query.deleted === 'true';
      const query = {
        societyName: req.user.societyName,
        towerNumber: flat.towerNumber,
        flatNumber: flat.flatNumber
      };
      if(showDeleted) query.isDeleted = true; else query.isDeleted = { $ne: true };
      const histories = await tenantHistoryModel.TenantHistory.find(query).sort({ fromDate: -1 });
      res.render('partials/tenantHistoryPartial', { flat, histories, isAdmin: req.user.isAdmin, showDeleted });
    } catch (err) {
      console.error(err);
      res.status(500).send('Server error');
    }
  } else {
    res.status(403).send('Unauthorized');
  }
};

// List recent tenant history entries across the society
exports.recentTenantHistories = async function (req, res) {
  if (req.isAuthenticated() && req.user.validation == 'approved') {
    try {
      const histories = await tenantHistoryModel.TenantHistory.find({ societyName: req.user.societyName, isDeleted: { $ne: true } })
        .sort({ createdAt: -1 })
        .limit(50);
      res.render('tenantHistoryRecent', { histories, isAdmin: req.user.isAdmin });
    } catch (err) {
      console.error(err);
      res.status(500).send('Server error');
    }
  } else {
    res.redirect('/login');
  }
};

// Partial for modal listing (no full layout)
exports.recentTenantHistoriesPartial = async function (req, res) {
  if (req.isAuthenticated() && req.user.validation == 'approved') {
    try {
      const showDeleted = req.query.deleted === '1' || req.query.deleted === 'true';
      const filter = { societyName: req.user.societyName };
      if(showDeleted) filter.isDeleted = true; else filter.isDeleted = { $ne: true };
      const histories = await tenantHistoryModel.TenantHistory.find(filter)
        .sort({ createdAt: -1 })
        .limit(50);
      res.render('partials/tenantHistoryRecentPartial', { histories, isAdmin: req.user.isAdmin, showDeleted });
    } catch (err) {
      console.error(err);
      res.status(500).send('Server error');
    }
  } else {
    res.status(403).send('Unauthorized');
  }
};

// Return audit log partial for a given flat (tower, flat)
exports.tenantHistoryAuditsForFlat = async function(req, res){
  if (req.isAuthenticated() && req.user.validation == 'approved') {
    try{
      const tower = req.params.tower;
      const flat = req.params.flat;
      const audits = await tenantHistoryAuditModel.TenantHistoryAudit.find({ societyName: req.user.societyName, towerNumber: tower, flatNumber: flat }).sort({ createdAt: -1 }).limit(200);
      res.render('partials/tenantHistoryAuditsPartial', { audits });
    }catch(err){
      console.error(err);
      res.status(500).send('Server error');
    }
  } else {
    res.status(403).send('Unauthorized');
  }
};

// Admin-only helper: seed a tenant history row for a given flat Id (creates collection entry)
exports.seedTenantHistoryForFlat = async function(req, res){
  if (req.isAuthenticated() && req.user.isAdmin) {
    try{
      const flatId = req.params.id;
      const flat = await flatModel.Flat.findById(flatId);
      if(!flat || flat.societyName !== req.user.societyName) return res.status(404).json({ error: 'Flat not found' });
      const th = new tenantHistoryModel.TenantHistory({
        societyName: req.user.societyName,
        towerNumber: flat.towerNumber,
        flatNumber: flat.flatNumber,
        tenantName: 'Seed Tenant',
        tenantContact: '',
        fromDate: new Date(),
        toDate: null,
        changedBy: req.user && (req.user.email || req.user.name || req.user._id) || ''
      });
      await th.save();
      await createTenantHistoryAudit(req.user.societyName, th.towerNumber, th.flatNumber, th._id, 'create', th.toObject(), req.user && (req.user.email || req.user.name || req.user._id));
      res.json({ success: true, message: 'Seed created', id: th._id });
    }catch(err){
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  } else {
    res.status(403).json({ error: 'Unauthorized' });
  }
};

// Restore a soft-deleted tenant history entry (admin only)
exports.restoreTenantHistory = async function(req, res){
  if (req.isAuthenticated() && req.user.isAdmin) {
    try{
      const id = req.params.id;
      const before = await tenantHistoryModel.TenantHistory.findById(id);
      if(!before || before.societyName !== req.user.societyName) return res.status(404).json({ success: false, error: 'Not found' });
      if(!before.isDeleted) return res.json({ success: false, error: 'Entry is not deleted' });
      await tenantHistoryModel.TenantHistory.findByIdAndUpdate(id, { isDeleted: false, deletedAt: null, deletedBy: '' });
      const after = await tenantHistoryModel.TenantHistory.findById(id);
      await createTenantHistoryAudit(before.societyName, before.towerNumber, before.flatNumber, before._id, 'restore', { before: before.toObject(), after: after.toObject() }, req.user && (req.user.email || req.user.name || req.user._id));
      res.json({ success: true, message: 'History restored' });
    }catch(err){ console.error(err); res.status(500).json({ success: false, error: 'Server error' }); }
  } else {
    res.status(403).json({ success: false, error: 'Unauthorized' });
  }
};

// Debug endpoint: returns counts and latest history for society (admin only)
exports.tenantHistoryDebug = async function(req, res){
  if (req.isAuthenticated() && req.user.isAdmin) {
    try{
      const society = req.user.societyName;
      const count = await tenantHistoryModel.TenantHistory.countDocuments({ societyName: society });
      const latest = await tenantHistoryModel.TenantHistory.findOne({ societyName: society }).sort({ createdAt: -1 });
      res.json({ count, latest });
    }catch(err){
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  } else {
    res.status(403).json({ error: 'Unauthorized' });
  }
};

// Show edit form in partial (admin only)
exports.showEditTenantHistoryPartial = async function (req, res) {
  if (req.isAuthenticated() && req.user.isAdmin) {
    try {
      const hist = await tenantHistoryModel.TenantHistory.findById(req.params.id);
      if (!hist || hist.societyName !== req.user.societyName) return res.status(404).send('Not found');
      res.render('partials/editTenantHistoryPartial', { hist });
    } catch (err) {
      console.error(err);
      res.status(500).send('Server error');
    }
  } else {
    res.status(403).send('Unauthorized');
  }
};

// Update history entry (admin only)
exports.updateTenantHistory = async function (req, res) {
  if (req.isAuthenticated() && req.user.isAdmin) {
    try {
      const id = req.params.id;
      const before = await tenantHistoryModel.TenantHistory.findById(id);
      if(!before || before.societyName !== req.user.societyName) return res.status(404).json({ success: false });
      const updates = {
        tenantName: req.body.tenantName,
        tenantContact: req.body.tenantContact || '',
        fromDate: req.body.fromDate ? new Date(req.body.fromDate) : null,
        toDate: req.body.toDate ? new Date(req.body.toDate) : null,
        changedBy: req.user && (req.user.email || req.user.name || req.user._id) || ''
      };
      await tenantHistoryModel.TenantHistory.findByIdAndUpdate(id, updates);
      const after = await tenantHistoryModel.TenantHistory.findById(id);
      // Audit update with before/after
      await createTenantHistoryAudit(before.societyName, before.towerNumber, before.flatNumber, before._id, 'update', { before: before.toObject(), after: after.toObject() }, req.user && (req.user.email || req.user.name || req.user._id));
      res.json({ success: true, message: 'History entry updated' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ success: false, error: 'Server error' });
    }
  } else {
    res.status(403).json({ success: false, error: 'Unauthorized' });
  }
};

// Delete history entry (admin only)
exports.deleteTenantHistory = async function (req, res) {
  if (req.isAuthenticated() && req.user.isAdmin) {
    try {
      const id = req.params.id;
      const before = await tenantHistoryModel.TenantHistory.findById(id);
      if(!before || before.societyName !== req.user.societyName) return res.status(404).json({ success: false });
      // Audit delete (store snapshot)
      await createTenantHistoryAudit(before.societyName, before.towerNumber, before.flatNumber, before._id, 'delete', before.toObject(), req.user && (req.user.email || req.user.name || req.user._id));
      // Soft-delete: mark as deleted
      await tenantHistoryModel.TenantHistory.findByIdAndUpdate(id, { isDeleted: true, deletedAt: new Date(), deletedBy: req.user && (req.user.email || req.user.name || req.user._id) || '' });
      res.json({ success: true, message: 'History entry soft-deleted' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ success: false, error: 'Server error' });
    }
  } else {
    res.status(403).json({ success: false, error: 'Unauthorized' });
  }
};

exports.updateFlat = async function (req, res) {
  if (req.isAuthenticated() && req.user.isAdmin) {
    try {
      const duplicate = await flatModel.Flat.findOne({
        societyName: req.user.societyName,
        towerNumber: req.body.towerNumber,
        flatNumber: req.body.flatNumber,
        _id: { $ne: req.params.id }
      });

      if (duplicate) {
        return res.render('editFlat', { flat: Object.assign(req.body, { _id: req.params.id }), error: 'Flat number already exists in this tower.', isAdmin: req.user.isAdmin });
      }

      // Fetch existing flat to compare tenant/status
      const oldFlat = await flatModel.Flat.findById(req.params.id);
      if (!oldFlat) return res.redirect('/flats');

      // If status is tenant, tenant name and tenantFrom must be provided
      if (req.body.status === 'tenant') {
        if (!req.body.tenantName || !req.body.tenantFrom) {
          return res.render('editFlat', { flat: Object.assign(req.body, { _id: req.params.id }), error: 'Tenant name and tenant start date are required when status is Tenant.', isAdmin: req.user.isAdmin });
        }
      }

      const tenantChanged = (
        oldFlat.status !== 'tenant' && req.body.status === 'tenant'
      ) || (
        oldFlat.status === 'tenant' && req.body.status !== 'tenant'
      ) || (
        oldFlat.tenantName !== req.body.tenantName
      ) || (
        oldFlat.tenantContact !== req.body.tenantContact
      ) || (!!req.body.tenantFrom);

      if (tenantChanged) {
        // Close previous active tenant history if any (fetch first so we can audit)
        const prev = await tenantHistoryModel.TenantHistory.findOne({
          societyName: req.user.societyName,
          towerNumber: oldFlat.towerNumber,
          flatNumber: oldFlat.flatNumber,
          toDate: null
        }).sort({ fromDate: -1 });
        if(prev){
          const newTo = req.body.tenantFrom ? new Date(req.body.tenantFrom) : new Date();
          await tenantHistoryModel.TenantHistory.findByIdAndUpdate(prev._id, { toDate: newTo });
          // Audit the update
          await createTenantHistoryAudit(req.user.societyName, prev.towerNumber, prev.flatNumber, prev._id, 'update', { before: prev.toObject(), after: Object.assign({}, prev.toObject(), { toDate: newTo }) }, req.user && (req.user.email || req.user.name || req.user._id));
        }

        // If new status is tenant, create a new history row
        if (req.body.status === 'tenant') {
          const th = new tenantHistoryModel.TenantHistory({
            societyName: req.user.societyName,
            towerNumber: req.body.towerNumber,
            flatNumber: req.body.flatNumber,
            tenantName: req.body.tenantName,
            tenantContact: req.body.tenantContact || '',
            fromDate: req.body.tenantFrom ? new Date(req.body.tenantFrom) : new Date(),
            toDate: null,
            changedBy: req.user && (req.user.email || req.user.name || req.user._id) || ''
          });
          await th.save();
          // Audit creation
          await createTenantHistoryAudit(req.user.societyName, th.towerNumber, th.flatNumber, th._id, 'create', th.toObject(), req.user && (req.user.email || req.user.name || req.user._id));
        }
      }

      await flatModel.Flat.findOneAndUpdate({ _id: req.params.id }, {
        towerNumber: req.body.towerNumber,
        flatNumber: req.body.flatNumber,
        flatType: req.body.flatType,
        floorNumber: req.body.floorNumber,
        area: parseFloat(req.body.area),
        ownerName: req.body.ownerName,
        ownerContact: req.body.ownerContact,
        tenantName: req.body.tenantName,
        tenantContact: req.body.tenantContact,
        status: req.body.status,
        monthlyRent: parseFloat(req.body.monthlyRent) || 0,
        maintenanceCharges: parseFloat(req.body.maintenanceCharges) || 0,
        amenities: req.body.amenities ? req.body.amenities.split(',').map(a => a.trim()) : [],
        parkingSlot: req.body.parkingSlot,
        notes: req.body.notes
      });

      res.redirect('/flats?notice=' + encodeURIComponent('Flat updated successfully'));
    } catch (err) {
      console.error(err);
      res.status(500).send('Server error');
    }
  } else {
    res.redirect('/login');
  }
};

exports.deleteFlat = async function (req, res) {
  if (req.isAuthenticated() && req.user.isAdmin) {
    try {
      await flatModel.Flat.findOneAndDelete({ _id: req.params.id });
      res.redirect('/flats?notice=' + encodeURIComponent('Flat deleted'));
    } catch (err) {
      console.error(err);
      res.status(500).send('Server error');
    }
  } else {
    res.redirect('/login');
  }
};

exports.checkFlat = async function (req, res) {
  if (req.isAuthenticated() && req.user.isAdmin) {
    const towerNumber = req.query.towerNumber;
    const flatNumber = req.query.flatNumber;
    const excludeId = req.query.excludeId;
    if (!towerNumber || !flatNumber) return res.json({ exists: false });
    try {
      const query = { societyName: req.user.societyName, towerNumber, flatNumber };
      if (excludeId) query._id = { $ne: excludeId };
      const found = await flatModel.Flat.findOne(query);
      res.json({ exists: !!found });
    } catch (err) {
      console.error(err);
      res.json({ exists: false });
    }
  } else {
    res.status(403).json({ error: 'Unauthorized' });
  }
};
