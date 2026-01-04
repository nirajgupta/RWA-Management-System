const flatModel = require('../models/flatModel');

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
      res.redirect('/flats');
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
        res.render('editFlat', { flat, isAdmin: req.user.isAdmin });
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

      res.redirect('/flats');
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
      res.redirect('/flats');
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
